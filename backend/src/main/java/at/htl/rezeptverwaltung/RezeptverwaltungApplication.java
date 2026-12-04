package at.htl.rezeptverwaltung;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class RezeptverwaltungApplication {
	public static void main(String[] args) {
		SpringApplication.run(RezeptverwaltungApplication.class, args);
	}
}
