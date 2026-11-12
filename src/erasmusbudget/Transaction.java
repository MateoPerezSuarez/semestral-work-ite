package erasmusbudget;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Base class for every money movement, in the stay's local currency.
 * Maps to the "transactions" table (single-table inheritance, column "kind").
 */
public abstract class Transaction {
    private final UUID id;
    private final double amount;
    private final LocalDate date;
    private final String description;

    protected Transaction(double amount, LocalDate date, String description) {
        if (amount <= 0) {
            throw new IllegalArgumentException("Amount must be greater than 0");
        }
        if (date == null) {
            throw new IllegalArgumentException("Date is required");
        }
        this.id = UUID.randomUUID();
        this.amount = amount;
        this.date = date;
        this.description = description;
    }

    /** Negative for money going out, positive for money coming in. */
    public abstract double getSignedAmount();

    public UUID getId() {
        return id;
    }

    public double getAmount() {
        return amount;
    }

    public LocalDate getDate() {
        return date;
    }

    public String getDescription() {
        return description;
    }

    @Override
    public String toString() {
        return String.format("%s  %-20s %10.2f", date, description, getSignedAmount());
    }
}
