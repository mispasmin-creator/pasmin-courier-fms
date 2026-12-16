# Dynamic Google Sheets Web App

`Code.gs` ko **alag Apps Script project** mein paste karein. Existing courier backend apne `doGet` aur `doPost` handlers use karta hai.

## 1. Setup aur deploy

1. Google Apps Script mein **New project** create karein. `Code.gs` editor mein is folder ka code paste karein.
2. **Project Settings → Script properties** mein `SPREADSHEET_ID` set karein. Google Sheet URL ya `/d/` aur `/edit` ke beech ka spreadsheet ID use karein.
3. `EXCLUDE_SHEET_GIDS` set karein. Pasmin workbook mein credential wala **logins** tab open karke URL ke `gid=` ke baad ka number daalein. Multiple private tabs ke numbers comma-separated daalein. Dedicated workbook mein koi private tab ho hi nahi toh `none` set karein. GID se exclusion tab rename hone ke baad bhi rahega.
4. **Deploy → New deployment → Web app** select karein. Pehle browser se verify karne ke liye **Execute as Me** aur **Who has access → Only myself** choose karein. Team ke direct Google sign-in ke liye **Execute as User accessing the web app** aur apne Google Workspace ka allowed audience choose karein. Har team user ko Sheet ka suitable access chahiye.
5. **Deploy** karein, Google permissions authorize karein aur `/exec` URL copy karein.

## 2. GET examples

Signed-in browser mein address bar se request karein:

```text
https://script.google.com/macros/s/DEPLOYMENT_ID/exec?action=listSheets
https://script.google.com/macros/s/DEPLOYMENT_ID/exec?sheet=Courier%20Master
https://script.google.com/macros/s/DEPLOYMENT_ID/exec
```

`listSheets` har eligible tab ka name aur gid return karta hai. `sheet` ke bina response mein sabhi eligible tabs aur unka data hota hai. Single-tab response mein `headers` aur `rows` milte hain. Headers case-sensitive hain. Row 1 mein duplicate headers hon toh API error deta hai. Unnamed columns aur blank rows skip hote hain. Zero aur false values preserve hoti hain. Dates spreadsheet timezone offset ke saath ISO-format strings mein return hoti hain.

**Pasmin workbook:** Har tab jise is API se read karna hai, uske headers row 1 mein hone chahiye. Agar aapke current Courier Master mein headers row 6 par hain, toh usko row-1 headers wale separate workbook/tab mein expose karein ya pehle header-row rule ko customize karein. Existing courier tab ka layout apne aap badlega nahi.

## 3. Website, mobile app ya backend

Private Google Web App ko alag website se browser `fetch` karte waqt Google sign-in redirect aur CORS ki restrictions aati hain. Apps Script `ContentService` response ko Google ke doosre origin par redirect karta hai, aur `TextOutput` mein custom CORS headers set karne ka method nahi hai. Website ya mobile app apne authenticated backend ko call kare. Backend Apps Script ko POST kare aur redirects follow kare.

Server integration ke liye Script Properties mein `READ_API_KEY` aur, agar app ko writes chahiye, alag `WRITE_API_KEY` set karein. Har key ke liye random secret kam se kam 32 characters ka use karein. Is backend flow ke liye **Execute as Me** aur anonymous requests allow karne wala **Anyone** option chahiye. Yeh options aapki Workspace policy ke hisaab se available ho sakte hain. Anonymous GET app data return nahi karta. POST data sirf valid key se return karta hai. Keys sirf backend environment mein rakhein.

Backend JS example:

```js
async function callSheets(payload, apiKey = process.env.SHEETS_READ_KEY) {
  const response = await fetch(process.env.SHEETS_WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    redirect: 'follow',
    body: JSON.stringify({ ...payload, key: apiKey }),
  });

  if (!response.ok) throw new Error(`Apps Script HTTP ${response.status}`);
  const result = await response.json();
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.data;
}

const tabs = await callSheets({ action: 'listSheets' });
const courier = await callSheets({ sheet: 'Courier Master' });
```

Write examples, sirf suitable test data aur tab par run karein:

```js
const key = process.env.SHEETS_WRITE_KEY;

await callSheets({
  action: 'append',
  sheet: 'Test Data',
  row: { 'Request ID': 'TEST-1', Status: 'Pending', 'New Field': 'Example' },
}, key);

await callSheets({
  action: 'update',
  sheet: 'Test Data',
  match: { header: 'Request ID', value: 'TEST-1' },
  row: { Status: 'Complete' },
}, key);

await callSheets({
  action: 'delete',
  sheet: 'Test Data',
  match: { header: 'Request ID', value: 'TEST-1' },
}, key);
```

Writes header names match karte hain. App ke naye keys right side mein columns add karte hain. Update supplied fields change karta hai aur unsupplied cells preserve karta hai. Explicit `null` existing field ko clear karta hai. Update/delete ke liye match value ka type same aur match unique hona chahiye. Delete poori matching data row delete karta hai. Formula-like app inputs text ke roop mein save hote hain.

## 4. Kab redeploy chahiye

| Change | Script ya deployment |
| --- | --- |
| Tabs add, rename, reorder ya delete | Agli request par latest data. Rename ke baad tab select karne wali client request ka name update karein. |
| Headers add, rename, reorder ya delete | Agli request par latest headers. Client kisi specific JSON key par depend karta hai toh us key ka use bhi update karein. |
| Rows add, edit ya delete | Agli request par latest rows. |
| Private tabs ke gids, workbook ID ya API keys change | Script Properties update karein. Code edit ya redeploy nahi chahiye. |
| API code, header-row rule ya deployment access permissions change | Existing deployment ko new version ya updated settings ke saath deploy karein. |

Caching intentionally off hai. Har request live Sheet padhti hai, isliye `refresh=true` ki zarurat nahi. App ko fresh data ke liye phir fetch karna hoga. Bade workbook ke liye ek tab at a time fetch karein.

Google docs: [Web Apps](https://developers.google.com/apps-script/guides/web) · [ContentService](https://developers.google.com/apps-script/guides/content) · [TextOutput](https://developers.google.com/apps-script/reference/content/text-output) · [Deployment versions](https://developers.google.com/apps-script/concepts/deployments)

