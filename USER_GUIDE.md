# Smart QR System: User Guide

For shop owners and staff. No technical knowledge needed.

## Contents

- [How it works](#how-it-works)
- [Log in](#log-in)
- [Dashboard](#dashboard)
- [Double Gold reports](#double-gold-reports)
- [Categories](#categories)
- [Items](#items)
- [QR Codes](#qr-codes)
- [Settings](#settings)
  - [Profile](#profile)
  - [Business card](#business-card)
  - [Customize](#customize)
- [What customers see](#what-customers-see)
- [Tips](#tips)
- [Common questions](#common-questions)

## How it works

1. You add **categories** (for example Drinks, Mains) and **items** (name, price, photo).
2. You create a **QR code** for each table, counter or shelf.
3. You print the QR codes and place them where customers sit.
4. Customers scan the code with their phone and see your menu. No app needed.

Changes you make appear to customers right away.

## Log in

1. Open the admin address given to you, for example `http://localhost:5173/login`.
2. Enter your email and password.
3. Forgot your password? Click **Forgot password**, enter your email and follow the link sent to you.

Use **Log out** in the sidebar when you finish, especially on a shared device.

## Dashboard

The first page after login. It shows:

- Totals for categories, items and QR codes.
- Quick actions such as **Add QR code**.
- Recently updated items.

Click a total card to see the full list. Click **Refresh** to reload the numbers.

### Double Gold reports

Double Gold shops see a **Reports** page in the sidebar. Gold shops do not see or have access to Double Gold pages.

Choose an overview, sales transactions, daily/weekly/monthly sales, product or category performance, cash summary, invoice status, or refund history. Use the date-range selector to filter results, including a custom start and end date. Sales, invoice, and refund lists support search and pagination.

The overview shows completed sales, discounts, collected tax, refunds, net revenue, cash retained, and invoice counts by payment status. Product and category results use the names and prices recorded with each sale, so later menu edits do not rewrite history. Cash figures include cash payments only.

Use **Excel** or **PDF** to download the selected report. Exports follow the selected date range. PDF files are print-ready; Excel files contain sortable report rows. Revenue is not profit and does not subtract product costs or expenses.

## Categories

Menu sections that group your items.

**Add a category**
1. Open **Categories**, then click **Add category**.
2. Enter a **Name**.
3. Set **Sort order**. Lower numbers appear first.
4. Keep **Active** ticked to show it to customers.
5. Save.

**Edit or delete**
- Use the pencil icon to edit, the bin icon to delete.
- An inactive category is hidden from customers but is not deleted.

## Items

The dishes and products you sell.

**Add an item**
1. Open **Items**, then click **Add item**.
2. Choose a **Category**.
3. Enter **Name**, **Description** and **Price**.
4. Upload an **Item image** (optional but recommended).
5. Set **Sort order**.
6. **Available**: untick to hide the item, for example when it is sold out.
7. **Featured**: tick to show it at the top of the menu in a featured section.
8. Save.

Use the search box and filters to find items quickly.

## QR Codes

One QR code per table, counter or shelf. Each code is unique.

**Add a QR code**
1. Open **QR Codes**, then click **Add QR code**.
2. Enter a **name or number**, for example `Table 01`.
3. Save. The code is created automatically.

**Actions on each row**

| Icon | Action |
|---|---|
| Eye | Preview the QR code and its link |
| Printer | Print the QR code |
| Download | Save the QR code as a PNG image |
| Pencil | Rename or change status |
| Bin | Delete. The printed code stops working. |

**Status**
- **Active**: customers can scan and see the menu.
- **Inactive**: scans are rejected. Click the status badge to switch.

Renaming a QR code keeps the same code. Deleting it, or regenerating its token, makes printed copies stop working.

## Settings

Open **Settings**. It has three tabs: **Profile**, **Business card** and **Customize**.

### Profile

Your shop details, shown to customers at the top of the menu.

| Field | Meaning |
|---|---|
| Shop name | Required. Shown in large text. |
| Description | A short line about your shop. |
| Logo | Upload an image. Square images work best. |
| Address | Up to 3 lines. |
| Phone | Contact number. |
| Currency code | 3 letters, for example USD, EUR, THB, MMK. Used for prices. |
| Shop active | When off, every customer QR code shows as invalid. |

Click **Save settings** to apply. Empty fields are not shown to customers.

### Business card

Makes a printable two-sided business card from your shop details.

The card uses your **saved** settings. Save Profile first, then open this tab.

**Front**: logo, shop name, description, "Scan. Explore. Enjoy." and a QR code.
**Back**: shop name, description, address, phone and currency. Empty fields are left out.

**Controls**

| Control | What it does |
|---|---|
| QR points to | Which QR code the card links to. Pick an active one. |
| Colors | Background and text color for the front and the back. |
| Save | Keeps your colors in this browser. |
| Reset | Returns to the default colors. Click Save to keep them. |
| Show trim / safe guides | Preview only. Red line = where the card is cut. Green line = keep text and QR inside it. Never printed. |
| Export with 0.125 in bleed | Adds extra edge beyond the cut line. Use it for print shops so cutting leaves no white edge. |
| Download icon | Saves the front and the back as two PNG files. |
| Printer icon | Prints front and back as two pages. |

**Printing tips**
- Card size is 3.5 × 2 inches at 300 DPI.
- In the print dialog set margins to **None** and scale to **100%**.
- Scan the printed card with your phone before ordering many copies.
- Colors are saved in your browser only. Another device starts with the default colors.

### Customize

Choose how customers see your menu.

- **Design**: Modern Grid, List View or Modern Showcase.
- **Appearance**: primary color, background color, font style and card appearance (Flat, Bordered, Elevated).
- **Preview**: see the menu on Mobile, Tablet or Desktop before saving. The preview uses sample items.

Click **Save design** to apply. Click **Discard changes** to go back to the last saved design.

On a phone, switch between **Customize** and **Preview** with the two tabs.

Custom colors apply in light mode. Customers who switch to dark mode see the dark theme.

## What customers see

After scanning a QR code:

- Your logo, shop name, description, address and phone.
- The table name, for example Table 01.
- Featured items first, then all categories.
- A search box and a category bar to jump around.
- A light or dark theme button.

Only **active** categories and **available** items are shown.

## Tips

- Upload clear item photos. They make the menu much more appealing.
- Set a sort order with gaps, for example 10, 20, 30, so you can insert items later.
- Mark sold-out items **Unavailable** instead of deleting them.
- Test every printed QR code with a phone before use.
- Use the Preview in Customize to check small screens.

## Common questions

**The customer sees "invalid" after scanning.**
The QR code is inactive, the shop is not active, or the code was deleted or regenerated. Check **QR Codes** and **Settings > Profile**.

**My changes do not show.**
Click Save. Customers see changes right away, but they may need to refresh their page.

**The business card shows a letter instead of my logo.**
Upload a logo in **Profile** and save. If it still fails, reload the page.

**My card colors are gone.**
Colors are saved per browser. Clearing browser data or using another device resets them.

**I forgot my password.**
Use **Forgot password** on the login page.

**Can I use more than one shop?**
Yes. The Main Admin can create a separate account for each shop. Each account sees and manages only its own shop data, and each shop's QR codes open that shop's menu.
