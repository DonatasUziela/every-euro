# Every Euro monthly budget plan

Each month has its own editable budget. Copying January into February gives February a starting point. Changing either budget afterwards leaves the other intact.

## Data model

```mermaid
erDiagram
    HOUSEHOLD ||--o{ HOUSEHOLD_MEMBER : has
    AUTH_USER ||--o{ HOUSEHOLD_MEMBER : joins
    HOUSEHOLD ||--o{ MONTHLY_BUDGET : owns
    HOUSEHOLD ||--o{ TRANSACTION : owns
    MONTHLY_BUDGET ||--o{ MONTHLY_ENVELOPE : contains
    MONTHLY_ENVELOPE o|--o{ TRANSACTION : receives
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
    MONTHLY_ENVELOPE {
        uuid id PK
        uuid household_id FK
        uuid budget_id FK
        string name
        decimal planned_amount
    }
    TRANSACTION {
        uuid id PK
        uuid household_id FK
        uuid user_id FK
        decimal amount
        date date
        uuid monthly_envelope_id FK "optional"
        string comment
    }
```

- Households and memberships are created and managed directly in the database. A membership links a household to a Supabase Auth user. Transactions identify the spending user through their household membership.
- All household members have equal access to that household's budgeting data. Row-level security restricts access to members, and relationships cannot cross households.
- Store one budget per household per calendar month, using the first day as the month key.
- Each monthly envelope belongs to one budget. Copying a budget creates fresh envelope IDs and copies income, names and planned amounts only.
- Spending can be entered without a budget or envelope. Select an envelope from the spending month, or leave it unassigned and edit it later.
- Include all spending in the monthly total. Show a warning linking to that month's unassigned spending. Each envelope subtracts only its own transactions from its planned amount.
- Move or unassign spending before removing its envelope.

## Database setup

For the existing database, back up first and run `supabase/remove-categories.sql` once during deployment. It preserves nonblank comments and fills blank ones with the old category name when available. It leaves unmatched transactions unassigned. Deploy the new client alongside this change.

For a fresh database, run `supabase/schema.sql` in the Supabase SQL Editor. **This resets the budgeting tables and deletes their data.** Create the household and membership directly in SQL with an existing Supabase Auth user ID, or edit and run `supabase/seed-december.sql` for a sample household.
