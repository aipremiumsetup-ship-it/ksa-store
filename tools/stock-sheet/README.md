# Stock sheet macro v6: how to install

This replaces the macro inside **Stock_Sheet.xlsm**. Your stock data isn't touched. The install takes about 5 minutes.

## What changes for the team

- **One search box** on the Menu tab accepts an **ASIN**, an **Amazon SKU**, or a **website SKU** (for example `LC-1473-BLK-40`).
- **Amazon orders work as before.** Paste the ASIN, then press MARK USED. No order number is needed.
- **Website orders.** Paste the website SKU shown on the order in the website dashboard. The macro then asks for the website order number (for example `KSA-100012-261218`, or just `100012`) and saves it on the pair's row.
- **Cartons show on the Menu tab** as soon as you type a code. The top tier is highlighted in green. There are no more popups to read.
- **Every MARK USED is recorded** in a new **Log** tab. If you make a mistake, press **UNDO LAST**.
- **Safety checks:**
  - It warns if the same website order is marked twice.
  - It asks before taking fewer pairs than you asked for.
  - It won't ask for an order number when the item is out of stock.
  - It asks before using a future date.
- The Stock tab gets two new columns: **G = Order No** and **H = Channel** (Website, Amazon or Other). Old rows stay as they are.

## Install (one time)

1. **Make a backup.** Copy `Stock_Sheet.xlsm` to `Stock_Sheet_backup.xlsm`.
2. Open `Stock_Sheet.xlsm` in Excel and click **Enable Content** if Excel asks.
3. Press **Alt + F11**. The VBA editor opens.
4. In the left panel, under *Modules*, right-click **modStock**, choose **Remove modStock...**, and answer **No** when asked to export.
5. Click **File > Import File...** and choose **modStock.bas**. A new *modStock* appears under Modules.
6. In the left panel, double-click the sheet named **(Menu)**, for example *Sheet1 (Menu)*. Open **MenuSheet.txt**, copy everything in it, and paste it into the empty white window.
7. Close the VBA editor.
8. Press **Alt + F8**, pick **Setup**, and click **Run**. The Menu tab is rebuilt with the new panel and buttons, and the **Website SKU** and **Log** tabs are created.
9. Press **Ctrl + S**. Keep the file type as *.xlsm*.

## Daily use

| Dispatching | Do this |
|---|---|
| Amazon order | Paste the ASIN in *ASIN / SKU*. Check the cartons on the right. Leave *Carton* blank to take from the top tier. Press **MARK USED**. |
| Website order | Paste the website SKU from the dashboard order, type the order number in *Website Order No* (or wait to be asked), then press **MARK USED**. |
| B2B / dealer | Pick Article, Color and Size from the dropdowns, then press **MARK USED**. The channel is saved as *Other*. |
| Made a mistake | Press **UNDO LAST**. The last mark is reversed and the reversal is written to the Log. |

## How the website uses this

Every 10 minutes the website reads the sheet:

> website stock = pairs with blank Use Date - website orders whose order number isn't in column G yet

So a website order stays off sale from the moment it's placed until the sheet shows it, even if someone forgets to mark it. If an order is shipped but not marked, the website dashboard (Orders page, "Stock sheet check") lists it so it can be fixed.
