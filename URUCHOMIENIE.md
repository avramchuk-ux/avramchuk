# Uruchomienie strony — 10 minut konfiguracji

1. Załóż repozytorium na GitHubie, np. `academic-website`.
2. Wgraj zawartość tej paczki do głównego katalogu repozytorium.
3. W Netlify wybierz import projektu z GitHub i wskaż repozytorium.
4. Plik `netlify.toml` ustawia komendę `node scripts/build-content.cjs` oraz katalog publikacji `dist`. Nie trzeba zmieniać ustawień ręcznie, o ile nie ma osobnych nadpisań dla wdrożenia produkcyjnego.
5. Po wdrożeniu włącz w Netlify **Identity**.
6. Ustaw **Invite only**.
7. Włącz **Git Gateway**.
8. Zaproś własny adres e-mail albo włącz logowanie przez GitHub/Google.
9. Wejdź na `https://twoj-adres.netlify.app/admin/`.
10. Zmień testowo jedno pole i kliknij **Publish**.

Od tego momentu normalne aktualizacje wykonujesz wyłącznie przez `/admin/`.
