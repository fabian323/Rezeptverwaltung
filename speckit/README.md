# Rezeptverwaltung – Neuaufbau mit Spec Kit

SWP1 - Projekt von Fabian und Michael

Dieser Ordner enthält den Neuaufbau der Rezeptverwaltung nach Spec-Driven Development mit
[GitHub Spec Kit](https://github.com/github/spec-kit). Die bisherige Version liegt in `../backend` und `../frontend`.

## Einrichten
Voraussetzungen: Python 3.11+, [uv](https://docs.astral.sh/uv/), Git, Claude Code.

```powershell
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
```

Claude Code **in diesem Ordner** (`speckit/`) starten, dann stehen die Skills aus `.claude/skills` zur Verfügung.

## Ablauf
1. `/speckit-constitution` – Projektgrundsätze festlegen
2. `/speckit-specify` – Anforderungen beschreiben (was und warum)
3. `/speckit-clarify` – offene Punkte klären (optional)
4. `/speckit-plan` – technischen Plan erstellen (Tech-Stack, Architektur)
5. `/speckit-tasks` – Aufgabenliste erzeugen
6. `/speckit-analyze` – Konsistenz prüfen (optional)
7. `/speckit-implement` – umsetzen
