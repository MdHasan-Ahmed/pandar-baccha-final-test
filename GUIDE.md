# Multi-product Combo Update (Pandarbaccha)

Ekta combo = Products tab er 2 theke 6 ta product + ekta combo dam.
Ei zip e shudhu **bodlano file** gulo ache, folder structure ager moto-i. Project folder e oi jayga e replace koro.

## Ki ki file ache (step onujayi)

| Step | Kaj | File |
|---|---|---|
| 1 | Sheet format + validation | `apps-script/Combos.gs` |
| 2 | Home page combo card | `offers.js`, `offers.css` |
| 3 | Cart (combo set, batil hoy) | `cart-core.js`, `cart.js`, `style.css` |
| 4 | Checkout | `checkout.js`, `checkout.html`, `checkout.css` |
| 5 | Server verify, stock, Items sheet | `apps-script/Code.gs`, `apps-script/Combos.gs` |
| 6 | Invoice | `invoice.js`, `invoice.html`, `invoice.css` (+ `checkout.js`) |

Notice: Offers.gs bodlay ni. Product page, shop page, nav etc. bodlay ni.

## Combos tab (Google Sheet)

Columns: `ComboNo, Title, Message, Benefit, Badge, ProductIDs, ComboPrice, Start, End, Status, Order, Check`

- `ComboNo`: 1, 2, 3 ... Chhobi: `images/combo/combo1.jpg`, `combo2.jpg` ... (na dile product er chhobi diye collage dekhabe)
- `ProductIDs`: Products tab er id, comma diye, 2 theke 6 ta. Jemon `1,5,12`
- `ComboPrice`: shob product er dam er jogfol er cheye kom hote hobe
- Color/size option wala product combo te dewa jabe na (Check column e error dekhabe)
- `Status`: Active / Paused / Ended. `Check` column auto, kichu likho na. `✅ LIVE` dekhaleei combo site e ache.
- Combo er kono product stock out hole combo nijei site theke lukabe.

## Deploy er age (ekbar)

1. Google Sheet: **File > Settings > Time zone = Asia/Dhaka**
2. Sheet er ekta copy rakho: **File > Make a copy**
3. Ager Combos tab e combo thakle likhe rakho. `setupCombos` oi tab er nam `Combos_old` kore dey.

## Deploy (ei kramey, shob ek sathe)

### A. Apps Script
1. `apps-script/Code.gs` ar `apps-script/Combos.gs` er puro content editor e replace koro.
   (Apni jodi Code.gs e nijer kono change kore thako, oita age mishiye nio, noile hariye jabe.)
2. Editor theke `setupCombos` Run koro (permission chaile Allow).
   - Test combo bosate `sampleCombos` Run korte paro. Eta shob combo muche dey, real combo thakle Run korio na.
3. Combos tab e notun format e combo likho, `Check` e `✅ LIVE` dekho.
4. **Deploy > Manage deployments > Edit > Version: New version > Deploy.** (URL ager-i thakbe)

### B. Site
1. Ei zip er shob file project folder e replace koro.
2. (Optional) `images/combo/combo1.jpg` ... chhobi dao.
3. `git add . && git commit -m "multi-product combo" && git push`
4. 1-2 minute por Ctrl+Shift+R diye hard refresh.

## Test checklist

1. Home page e combo card: dam, "Save ৳...", product list.
2. Pura combo cart e nao, checkout e giye COD order dao. Dekho:
   - Orders tab e total thik
   - Items tab e `ComboNo` / `ComboSet` ache
   - Invoice e combo group ar "সাশ্রয়"
   - Products tab er `baki` proti product er 1 kore kommeche
3. Ekta product bad dao: "কম্বো ছাড় বাতিল হয়েছে, নিয়মিত দাম প্রযোজ্য" asbe, baki product regular dam e.
4. Ek-i combo duibar nao: 2 ta alada set, order dile proti product er 2 kore stock kome.
5. Coupon: combo dam er upor lage.
6. Stock out: ekta product er stock 0 koro, combo ~1 minute e lukabe, Check e "⚠ স্টক শেষ". Test sheshe stock ferot dao.
7. Purono (combo chhara) ekta normal order, agertar moto cholbe.

## Somossha hole

- Combo site e dekhay na: Combos tab er `Check` column dekho.
- Order e error: Apps Script **Executions** e log dekho. Error `combo` = combo ar chalu nai ba set adhura. Error `price` = total mele na.
- Site e combo ashche na: Apps Script e "New version" deploy hoyeche ki na dekho.
- Cart e combo er dam regular dekhay: Sheet e combo `Active` ar `Check` e `✅ LIVE` ki na dekho.

## Dam bhag er niyom (browser ar server ek)

Combo dam product id baro-hishab e sajiye bhag hoy: proti product = round(dam x combo dam / mot dam), shesh product baki tuku nei. Jemon 850/720/450, combo 1920: 808 + 684 + 428.
