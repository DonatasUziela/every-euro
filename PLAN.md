# Every Euro monthly budget plan

Each month has its own editable budget. Copying January into February gives February a starting point. Changing either budget afterwards leaves the other intact.

## Data model

```mermaid
erDiagram
    MONTHLY_BUDGET ||--o{ MONTHLY_ENVELOPE : contains
    ENVELOPE ||--o{ MONTHLY_ENVELOPE : identifies
    MONTHLY_ENVELOPE ||--o{ ENVELOPE_CATEGORY : includes
    CATEGORY ||--o{ ENVELOPE_CATEGORY : classifies
    CATEGORY ||--o{ TRANSACTION : classifies
    PERSON ||--o{ TRANSACTION : spends

    MONTHLY_BUDGET {
        uuid id PK
        date month UK
        decimal income
    }
    ENVELOPE {
        uuid id PK
        string type
        boolean archived
    }
    MONTHLY_ENVELOPE {
        uuid id PK
        uuid budget_id FK
        uuid envelope_id FK
        string name
        decimal planned_amount
    }
    ENVELOPE_CATEGORY {
        uuid monthly_envelope_id PK,FK
        uuid category_id PK,FK
    }
    CATEGORY {
        uuid id PK
        string name
    }
    TRANSACTION {
        uuid id PK
        uuid category_id FK
        uuid person_id FK
        decimal amount
        date date
    }
    PERSON {
        uuid id PK
        string name
    }
```

- Store one budget per calendar month, using the first day as the month key.
- Keep a stable envelope ID across months. Each budget can contain that ID at most once. The monthly record holds the editable name, planned amount and links to categories.
- Manage categories independently. Assign categories from the envelope editor only. Each envelope can include multiple categories, and each category can belong to at most one envelope per month.
- Keep transactions linked to a category and person. The transaction date determines which month's category assignments apply. Changing those assignments leaves transaction records intact.
- Calculate envelope spending by summing matching transactions for the month. Remaining funds equal the planned amount minus spending. Unallocated income equals monthly income minus all planned amounts.

## Iteration 1 — Independent monthly budgets

- [ ] Open the current month by default. Add previous and next month navigation across year boundaries.
- [ ] Open an existing budget without overwriting it. For a missing month, offer to copy the previous month's plan or start empty if no previous budget exists.
- [ ] Copy income, envelope names, planned amounts and category assignments. Reuse envelope and category IDs, creating fresh monthly records and links. Never copy transactions.
- [ ] Allow edits to any selected month. Changes to income, envelope amounts, names and category assignments affect only that month. Removing an envelope removes only its monthly record and links.
- [ ] Recalculate spending and remaining amounts when the selected month, assignments or transactions change.

### Acceptance check

Create January with a €650 Food envelope covering Groceries and Restaurants. Record a €40 restaurant purchase in January. Copy January into February and split Food into €500 for Groceries and €150 for Eating out. January should still show €610 remaining in Food. February should show the full €650 available until a February purchase is recorded.
