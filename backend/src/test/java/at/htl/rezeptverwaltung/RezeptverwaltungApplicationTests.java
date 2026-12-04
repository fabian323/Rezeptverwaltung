package at.htl.rezeptverwaltung;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

/** Startet die komplette Anwendung gegen eine frische In-Memory-Datenbank: Flyway-Migration und Hibernate-Schemaprüfung müssen zusammenpassen. */
@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1", "app.data-dir=target/test-data"})
class RezeptverwaltungApplicationTests {

	@Test
	void contextLoads() {
	}

}
