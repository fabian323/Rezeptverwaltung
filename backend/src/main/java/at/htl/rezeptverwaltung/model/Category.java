package at.htl.rezeptverwaltung.model;

import jakarta.persistence.*;

@Entity
public class Category {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne(optional = false)
    public Tenant tenant;
    @Column(nullable = false)
    public String name;
}
