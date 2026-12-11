# Search & Filtering

Find and filter content efficiently in collections.

## Search

### Basic Search
1. Open any collection (e.g., Products, Posts)
2. Use the **Search** box at the top
3. Type your search query
4. Results appear in real-time

### What Gets Searched
Search looks in:
- Title/name fields
- Description/content
- Most text fields in the collection
- Does NOT search in file content (PDFs, etc.)

### Search Tips
- **Partial search** — Type a few letters to find matches
- **Case insensitive** — "product" finds "Product"
- **Spaces matter** — "red shirt" finds items with both words
- **Special characters** — Some characters need exact matching

## Filtering

### Opening Filters
Most collections have a **Filters** button or section:
1. Click **Filters** or **Advanced Filters**
2. Choose the field to filter by
3. Select filter operator and value
4. More filters can be added
5. Results update automatically

### Common Filter Types

#### Equals / Is
Exact match:
- Status = Published
- Category = Electronics
- Author = John Doe

#### Contains / Like
Partial match:
- Title contains "Summer"
- Description contains "organic"

#### Greater Than / Less Than
Numeric or date ranges:
- Price > 100
- Created date > Jan 1, 2024

#### Date Range
- Updated date between Jan 1 and Dec 31, 2024
- Created in last 30 days

#### Is Empty / Is Not Empty
- Author is empty (unassigned)
- Rating is not empty

#### Relationship Filters
Filter by related items:
- Products in category "Electronics"
- Orders by customer "John Doe"
- Posts with tag "Tutorial"

### Combining Filters

Multiple filters can be combined:
1. Add first filter (e.g., Status = Published)
2. Add second filter (e.g., Category = Blog)
3. Add third filter (e.g., Author = Sarah)

Filters use AND logic (all conditions must match).

### Saving Filters

Some systems allow saving filter combinations:
1. Set up filters
2. Click **Save Filter** or similar
3. Give the filter a name
4. Reuse it later

## Sorting

### Sort Options
1. Click column headers to sort
2. Click again to reverse order (ascending/descending)
3. Arrows show sort direction

### Multi-Column Sort
Some collections support sorting by multiple columns:
1. Click primary sort column
2. Hold Shift and click secondary column
3. Results sorted by both

### Default Sort
Collections usually default to:
- Newest first (by created date)
- Alphabetical (by title)
- Some custom sort (depends on collection)

## Common Search Scenarios

### Find Unpublished Content
- **Filter:** Status = Draft
- Shows all draft posts, pages, products

### Find Recent Orders
- **Filter:** Created date > Last 7 days
- **Sort:** Newest first

### Find Product by Price Range
- **Filter:** Price > 50 AND Price < 200
- **Sort:** Price ascending

### Find Posts by Author
- **Filter:** Author = "Jane Smith"
- **Sort:** Created date descending

### Find Items Without Images
- **Filter:** Featured image is empty
- Action: Add images to these items

### Find Related Content
- **Filter:** Category = "Tutorial"
- **Filter:** Tags contains "WordPress"
- **Sort:** Date newest first

## Advanced Search

### Boolean Operators (if supported)
- **AND** — All terms must appear: "python AND tutorial"
- **OR** — Either term can appear: "dog OR puppy"
- **NOT** — Exclude term: "python NOT java"
- **Quotes** — Exact phrase: "machine learning"

### Regex Search (if enabled)
Some collections support regex patterns for advanced matching:
- `^[A-Z].*` — Starts with capital letter
- `\d{3}-\d{3}-\d{4}` — Phone number format

Contact admin if regex search is needed.

## Search Performance Tips

1. **Be specific** — Search for exact terms when possible
2. **Use filters** — Narrow results with filters before searching
3. **Shorter queries** — "Python" instead of "How to learn Python"
4. **Avoid wildcards** — Not needed, search is fuzzy

## Clearing Searches & Filters

1. Click **Clear** or **Reset** button
2. Or delete individual filters
3. Or clear search box and press Enter

## Search History

Some collections track recent searches:
- Previous searches appear in dropdown
- Click to reuse a past search
- Saves time on repeated queries
