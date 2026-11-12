package erasmusbudget;

import java.time.LocalDate;

public class Income extends Transaction {

    public enum Source {
        ERASMUS_GRANT, NATIONAL_GRANT, FAMILY, JOB, OTHER
    }

    private final Source source;

    public Income(double amount, LocalDate date, String description, Source source) {
        super(amount, date, description);
        if (source == null) {
            throw new IllegalArgumentException("An income needs a source");
        }
        this.source = source;
    }

    @Override
    public double getSignedAmount() {
        return getAmount();
    }

    public Source getSource() {
        return source;
    }
}
