package at.htl.rezeptverwaltung.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class SpaController {
    @GetMapping({"/login", "/recipes", "/recipes/**", "/shopping", "/settings", "/admin", "/admin/**", "/team", "/team/**", "/inbox"})
    public String forward() { return "forward:/index.html"; }
}
