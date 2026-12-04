package at.htl.rezeptverwaltung.model;

import jakarta.persistence.Embeddable;

@Embeddable
public class Ingredient {
    public String name;
    public Double amount;
    public String unit;
    public Ingredient() {}
    public Ingredient(String name, Double amount, String unit) { this.name = name; this.amount = amount; this.unit = unit; }
}
