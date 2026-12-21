# PO Control Tower · Flipkart Minutes

Live page: https://oogabooga-2305.github.io/po-control-tower/

Tracks Flipkart Minutes purchase orders from PO to GRN: acceptance and rejection by state, city, warehouse and SKU.

## How it updates

Every day at about 2 pm IST, a Claude scheduled task reads three Google Sheets
(FK Minutes GRN Tracker, PO Data - Vendor Hub, MP Consignments - Status),
checks them, and commits fresh files to `data/`. GitHub Pages republishes the
site about a minute later. If a sheet looks broken, the run stops and the
previous day's data stays up.

## Files

- `index.html`: the page
- `js/`: `dash.js` loads the data, `model.js` joins the sheets on PO number and works out every number, `ui.js` draws the page
- `data/`: the daily CSV files, `fkm_sales.json` (FK Minutes sales from the Daily Tracker file, updated by hand for now), plus fixed files for the map (`india_states.json`, `city_points.json`) and city/state rules (`places.json`)
