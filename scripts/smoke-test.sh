#!/usr/bin/env bash
# End-to-end API smoke test for Adel's coffee
set -u
B=http://localhost:3000
A='x-admin-pin: 1234'
J='Content-Type: application/json'
pass=0; fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS $1"; pass=$((pass+1)); else echo "FAIL $1 (got '$2' want '$3')"; fail=$((fail+1)); fi; }

menu=$(curl -s $B/api/menu); check "menu has 5 items" "$(echo "$menu" | jq '.products|length')" 5

# pharmacy (approved) sign-in
T=$(curl -s -XPOST $B/api/auth/signin -H "$J" -d '{"phone":"050 111 1111"}' | jq -r .token)
check "pharmacy signin" "$( [ ${#T} -gt 20 ] && echo ok)" ok
H="Authorization: Bearer $T"

# use the 1 free spanish latte
o=$(curl -s -XPOST $B/api/orders -H "$J" -H "$H" -d '{"type":"instant","lines":[{"productId":"p_spanish","qty":2,"freeQty":1},{"productId":"p_arabic","qty":3}]}')
check "instant order status new" "$(echo "$o" | jq -r .order.status)" new
check "discount applied" "$(echo "$o" | jq .order.discount)" 2
OID=$(echo "$o" | jq -r .order.id)
check "free balance now 0" "$(curl -s $B/api/loyalty -H "$H" | jq '[.loyalty[]|select(.productId=="p_spanish")][0].freeAvailable')" 0

# try to over-redeem -> 409
code=$(curl -s -o /dev/null -w '%{http_code}' -XPOST $B/api/orders -H "$J" -H "$H" -d '{"type":"instant","lines":[{"productId":"p_spanish","qty":1,"freeQty":1}]}')
check "over-redeem rejected" "$code" 409

# deliver -> accrual: arabic 7+3=10 -> 1 free, cups 0; spanish 4+1 paid =5
curl -s -XPATCH $B/api/admin/orders/$OID -H "$J" -H "$A" -d '{"status":"preparing"}' >/dev/null
d=$(curl -s -XPATCH $B/api/admin/orders/$OID -H "$J" -H "$A" -d '{"status":"delivered"}')
check "earned arabic free" "$(echo "$d" | jq -r '.earned[0]')" "قهوة عربية"
L=$(curl -s $B/api/loyalty -H "$H")
check "arabic cups reset" "$(echo "$L" | jq '[.loyalty[]|select(.productId=="p_arabic")][0].cups')" 0
check "arabic free 1" "$(echo "$L" | jq '[.loyalty[]|select(.productId=="p_arabic")][0].freeAvailable')" 1
check "spanish cups 5" "$(echo "$L" | jq '[.loyalty[]|select(.productId=="p_spanish")][0].cups')" 5
# double delivered is blocked (no double accrual)
code=$(curl -s -o /dev/null -w '%{http_code}' -XPATCH $B/api/admin/orders/$OID -H "$J" -H "$A" -d '{"status":"cancelled"}')
check "terminal status locked" "$code" 409

# cancel refunds free cup
o2=$(curl -s -XPOST $B/api/orders -H "$J" -H "$H" -d '{"type":"instant","lines":[{"productId":"p_arabic","qty":1,"freeQty":1}]}' | jq -r .order.id)
curl -s -XPOST $B/api/orders/$o2/cancel -H "$H" >/dev/null
check "cancel refunds free" "$(curl -s $B/api/loyalty -H "$H" | jq '[.loyalty[]|select(.productId=="p_arabic")][0].freeAvailable')" 1

# scheduled: too soon rejected, valid accepted (timezone-safe)
DATE=$(TZ=Asia/Amman date -d '+2 days' +%F)
code=$(curl -s -o /dev/null -w '%{http_code}' -XPOST $B/api/orders -H "$J" -H "$H" -d "{\"type\":\"scheduled\",\"scheduledDate\":\"$(TZ=Asia/Amman date +%F)\",\"scheduledTime\":\"$(TZ=Asia/Amman date -d '+5 min' +%H:%M)\",\"lines\":[{\"productId\":\"p_espresso\",\"qty\":1}]}")
check "scheduled too soon rejected" "$code" 400
s=$(curl -s -XPOST $B/api/orders -H "$J" -H "$H" -d "{\"type\":\"scheduled\",\"scheduledDate\":\"$DATE\",\"scheduledTime\":\"09:15\",\"lines\":[{\"productId\":\"p_espresso\",\"qty\":1}]}")
check "scheduled stored as UTC (09:15 Amman = 06:15Z)" "$(echo "$s" | jq -r .order.scheduledFor | cut -c12-16)" "06:15"

# recurring create + skip + pause
r=$(curl -s -XPOST $B/api/orders -H "$J" -H "$H" -d '{"type":"recurring","recurring":{"timeOfDay":"23:55","days":[0,1,2,3,4,5,6]},"lines":[{"productId":"p_turkish","qty":2}]}')
RID=$(echo "$r" | jq -r .recurring.id)
check "recurring created" "$( [ "$RID" != null ] && echo ok)" ok
sk=$(curl -s -XPATCH $B/api/recurring/$RID -H "$J" -H "$H" -d '{"skipToday":true}')
check "skip today" "$(echo "$sk" | jq .recurring.today.skipped)" true
pz=$(curl -s -XPATCH $B/api/recurring/$RID -H "$J" -H "$H" -d '{"paused":true}')
check "paused" "$(echo "$pz" | jq .recurring.paused)" true

# menu CRUD + JOD decimal price edit + archive referenced item
np=$(curl -s -XPOST $B/api/admin/menu -H "$J" -H "$A" -d '{"nameAr":"موكا","nameEn":"Mocha","price":1.75,"category":"إسبريسو"}')
NPID=$(echo "$np" | jq -r .product.id)
check "new item default threshold 10" "$(echo "$np" | jq .product.loyaltyThreshold)" 10
curl -s -XPATCH $B/api/admin/menu/$NPID -H "$J" -H "$A" -d '{"price":2.25,"isAvailable":false}' >/dev/null
check "menu reflects edit" "$(curl -s $B/api/menu | jq "[.products[]|select(.id==\"$NPID\")][0].price")" 2.25
code=$(curl -s -o /dev/null -w '%{http_code}' -XPOST $B/api/orders -H "$J" -H "$H" -d "{\"type\":\"instant\",\"lines\":[{\"productId\":\"$NPID\",\"qty\":1}]}")
check "out-of-stock order rejected" "$code" 409
check "unreferenced hard delete" "$(curl -s -XDELETE $B/api/admin/menu/$NPID -H "$A" | jq .deleted)" true
check "referenced item archived" "$(curl -s -XDELETE $B/api/admin/menu/p_espresso -H "$A" | jq .archived)" true
check "archived hidden from menu" "$(curl -s $B/api/menu | jq '.products|length')" 4
curl -s -XPATCH $B/api/admin/menu/p_espresso -H "$J" -H "$A" -d '{"isArchived":false,"isAvailable":true}' >/dev/null

# pending shop approval on first delivery
T2=$(curl -s -XPOST $B/api/auth/signin -H "$J" -d '{"phone":"0502222222"}' | jq -r .token)
o3=$(curl -s -XPOST $B/api/orders -H "$J" -H "Authorization: Bearer $T2" -d '{"type":"instant","lines":[{"productId":"p_arabic","qty":1}]}')
check "new shop order pending_approval" "$(echo "$o3" | jq -r .order.status)" pending_approval
dd=$(curl -s -XPATCH $B/api/admin/orders/o_seed_2 -H "$J" -H "$A" -d '{"status":"delivered"}')
check "first delivery approves shop" "$(echo "$dd" | jq .shopApproved)" true
check "waiting orders released" "$(curl -s $B/api/orders -H "Authorization: Bearer $T2" | jq -r "[.orders[]|select(.id==\"$(echo "$o3" | jq -r .order.id)\")][0].status")" new

# new shop registration + PIN
code=$(curl -s -o /dev/null -w '%{http_code}' -XPOST $B/api/auth/signin -H "$J" -d '{"phone":"0503333333","shopName":"مخبز","locationNote":"بجانب المسجد","pin":"4321"}')
check "register new shop" "$code" 200
code=$(curl -s -o /dev/null -w '%{http_code}' -XPOST $B/api/auth/signin -H "$J" -d '{"phone":"0503333333","pin":"0000"}')
check "wrong pin rejected" "$code" 401

check "admin bad pin" "$(curl -s -o /dev/null -w '%{http_code}' $B/api/admin/orders -H 'x-admin-pin: 9')" 401
check "admin queue ok" "$(curl -s $B/api/admin/orders -H "$A" | jq '.orders|length>0')" true
check "admin recurring ok" "$(curl -s $B/api/admin/recurring -H "$A" | jq '.recurring|length')" 2
for p in / /cart /orders /account /admin; do check "page $p" "$(curl -s -o /dev/null -w '%{http_code}' $B$p)" 200; done
echo "== $pass passed, $fail failed"
