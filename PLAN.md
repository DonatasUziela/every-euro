# Every Euro monthly budget plan

Each month has its own editable budget. Copying January into February gives February a starting point. Changing either budget afterwards leaves the other intact.

## Data model

```mermaid
erDiagram
    HOUSEHOLD ||--o{ HOUSEHOLD_MEMBER : has
    AUTH_USER ||--o{ HOUSEHOLD_MEMBER : joins
    HOUSEHOLD ||--o{ MONTHLY_BUDGET : owns
    HOUSEHOLD ||--o{ ENVELOPE : owns
    HOUSEHOLD ||--o{ CATEGORY : owns
    HOUSEHOLD ||--o{ TRANSACTION : owns
    MONTHLY_BUDGET ||--o{ MONTHLY_ENVELOPE : contains
    ENVELOPE ||--o{ MONTHLY_ENVELOPE : identifies
    MONTHLY_ENVELOPE ||--o{ ENVELOPE_CATEGORY : includes
    CATEGORY ||--o{ ENVELOPE_CATEGORY : classifies
    CATEGORY ||--o{ TRANSACTION : classifies
    HOUSEHOLD_MEMBER ||--o{ TRANSACTION : spends

    HOUSEHOLD {
        uuid id PK
        string name
    }
    HOUSEHOLD_MEMBER {
        uuid household_id PK,FK
        uuid user_id PK,FK
    }
    AUTH_USER {
        uuid id PK
    }
    MONTHLY_BUDGET {
        uuid id PK
        uuid household_id FK
        date month
        decimal income
    }
    ENVELOPE {
        uuid id PK
        uuid household_id FK
        string type
        boolean archived
    }
    MONTHLY_ENVELOPE {
        uuid id PK
        uuid household_id FK
        uuid budget_id FK
        uuid envelope_id FK
        string name
        decimal planned_amount
    }
    ENVELOPE_CATEGORY {
        uuid household_id FK
        uuid budget_id FK
        uuid monthly_envelope_id PK,FK
        uuid category_id PK,FK
    }
    CATEGORY {
        uuid id PK
        uuid household_id FK
        string name
    }
    TRANSACTION {
        uuid id PK
        uuid household_id FK
        uuid category_id FK
        uuid user_id FK
        decimal amount
        date date
    }
```

- Households and memberships are created and managed directly in the database. A membership links a household to a Supabase Auth user. Transactions identify the spending user through their household membership.
- All household members have equal access to that household's budgeting data. Row-level security restricts access to members, and relationships cannot cross households.
- Store one budget per household per calendar month, using the first day as the month key.
- Keep a stable envelope ID across months. Each budget can contain that ID at most once. The monthly record holds the editable name, planned amount and links to categories.
- Manage categories independently. Assign categories from the envelope editor only. Each envelope can include multiple categories, and each category can belong to at most one envelope per month.
- Keep transactions linked to a category and household member. The transaction date determines which month's category assignments apply. Changing those assignments leaves transaction records intact.
- Calculate envelope spending by summing matching transactions for the month. Remaining funds equal the planned amount minus spending. Unallocated income equals monthly income minus all planned amounts.

## Database setup

Run `supabase/schema.sql` in the Supabase SQL Editor to recreate the budgeting tables. **This deletes existing budgeting data**, but leaves authentication users and the persistence demo table intact. It does not update the application to use these tables.

Create a household and add an existing Supabase Auth user's UUID to `household_members` directly in the SQL Editor. To populate an example instead, edit the user UUID in `supabase/seed-december.sql` and run it after the schema. Each run creates a separate sample household. Add or remove members directly in the database; the app cannot manage households or memberships. A member with recorded transactions cannot be removed (and their Auth account cannot be deleted) until those transactions are reassigned or deleted.

## Iteration 1 — Independent monthly budgets

- [ ] Open the current month by default. Add previous and next month navigation across year boundaries.
- [ ] Open an existing budget without overwriting it. For a missing month, offer to copy the previous month's plan or start empty if no previous budget exists.
- [ ] Copy income, envelope names, planned amounts and category assignments. Reuse envelope and category IDs, creating fresh monthly records and links. Never copy transactions.
- [ ] Allow edits to any selected month. Changes to income, envelope amounts, names and category assignments affect only that month. Removing an envelope removes only its monthly record and links.
- [ ] Recalculate spending and remaining amounts when the selected month, assignments or transactions change.

### Acceptance check

Create January with a €650 Food envelope covering Groceries and Restaurants. Record a €40 restaurant purchase in January. Copy January into February and split Food into €500 for Groceries and €150 for Eating out. January should still show €610 remaining in Food. February should show the full €650 available until a February purchase is recorded.
