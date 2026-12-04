package at.htl.rezeptverwaltung.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

	/** E-Mail muss kleingeschrieben übergeben werden (wie in AppUser gespeichert). */
	Optional<AppUser> findByEmail(String email);

	boolean existsByEmail(String email);
}
