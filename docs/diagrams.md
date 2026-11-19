# Diagrams

## Class diagram (`src/models.py`)

```mermaid
classDiagram
    class Transaction {
        +float amount
        +date day
        +str description
        +signed_amount() float
    }
    class Expense {
        +str category
        +signed_amount() float  "-amount"
    }
    class Income {
        +signed_amount() float  "+amount"
    }
    class Stay {
        +str city
        +date start
        +date end
        +float budget
        +str currency
        +list transactions
        +add(transaction)
        +balance() float
        +total_spent() float
        +spent_by_category() dict
        +remaining_budget() float
        +days_left(today) int
        +daily_allowance(today) float
    }
    Transaction <|-- Expense
    Transaction <|-- Income
    Stay "1" *-- "0..*" Transaction
```

## Program flow (`main.py`)

```mermaid
flowchart TD
    A[python main.py COMMAND] --> B[argparse reads the command]
    B --> C{command}
    C -- new --> D[create Stay] --> S[save JSON file]
    C -- other --> L[load Stay from JSON file]
    L -- file missing --> E[print error, exit code 1]
    L --> F{command}
    F -- expense / income --> G[add Transaction] --> S
    F -- list --> H[print transactions]
    F -- summary --> I[calculate and print summary]
    S --> O[print confirmation]
```

## Database of the web app (`DATABASE/supabase_schema.sql`)

```mermaid
erDiagram
    users ||--o{ stays : has
    stays ||--o{ transactions : contains
    users {
        uuid id PK
        text name
        text email
    }
    stays {
        uuid id PK
        uuid user_id FK
        text city
        date start_date
        date end_date
        numeric budget
        char currency
    }
    transactions {
        uuid id PK
        uuid stay_id FK
        text kind "EXPENSE or INCOME"
        numeric amount
        date date
        text description
        text category "only for EXPENSE"
    }
```
