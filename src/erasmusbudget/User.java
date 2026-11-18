package erasmusbudget;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/** Maps to the "users" table. */
public class User {
    private final UUID id;
    private final String name;
    private final String email;
    private final String homeCurrency;
    private final List<ErasmusStay> stays = new ArrayList<>();

    public User(String name, String email, String homeCurrency) {
        if (name == null || name.trim().isEmpty()) {
            throw new IllegalArgumentException("Name is required");
        }
        this.id = UUID.randomUUID();
        this.name = name;
        this.email = email;
        this.homeCurrency = homeCurrency == null ? "EUR" : homeCurrency;
    }

    public void addStay(ErasmusStay stay) {
        stays.add(stay);
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEmail() {
        return email;
    }

    public String getHomeCurrency() {
        return homeCurrency;
    }

    public List<ErasmusStay> getStays() {
        return Collections.unmodifiableList(stays);
    }
}
