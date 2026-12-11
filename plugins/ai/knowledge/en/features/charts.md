# Charts & Visualizations

Ask the Copilot to visualize your data with live, interactive charts.

## Asking for Charts

Use natural language to request visualizations:

- "Show me orders per day for the last 30 days"
- "Chart revenue by category this month"
- "Graph product sales by week"
- "Compare Q1 vs Q2 orders"
- "Show a breakdown of customers by country"

## Chart Types

The Copilot can create:

- **Line charts** — Trends over time
- **Bar charts** — Comparisons between categories
- **Stacked bar charts** — Multiple series comparisons
- **Area charts** — Cumulative trends
- **Pie/Donut charts** — Proportions and distributions
- **Tables** — Raw data display

The Copilot picks the best chart type automatically, or you can specify:
- "Show a pie chart of orders by status"
- "Create a line graph of daily revenue"

## Chart Features

### Data Table Toggle
Click "Show data" to see the raw numbers behind the chart. Useful for accessibility and verification.

### Refresh
Click the refresh button to update the chart with the latest data. The original query runs again with current permissions.

### Export
- **Download CSV** — Get the data as a spreadsheet
- **Download PNG** — Save the chart as an image
- **Copy as table** — Copy markdown table to clipboard

### Expand
Click expand to view the chart in a larger modal window.

## Data Security

Charts respect your data access permissions:
- You only see data from collections you can read
- Excluded fields cannot be used in charts
- Refresh re-runs the query as your current user

## Chart Badges

- **"Based on first 10,000 records"** — The dataset was large and results are sampled
- **"AI-computed: verify before use"** — The model generated the numbers (rare, requires special config)

## Examples

### Time-Based Trends
"Show orders per day this month"
→ Line chart with dates on x-axis, order count on y-axis

### Category Breakdowns
"Chart products by category"
→ Bar chart showing product count per category

### Revenue Analysis
"Show revenue by payment method"
→ Pie chart showing proportion of revenue per method

### Comparisons
"Compare this month's orders to last month"
→ Grouped bar chart with both periods

## Tips

- Be specific about time ranges: "last 30 days", "this quarter", "2024"
- Mention the collection: "orders", "products", "customers"
- Specify what to measure: "count", "total revenue", "average price"
- Charts work best with numeric and date fields
