# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests/ui/login.spec.js >> Pengujian Tampilan Halaman Login OpenEMR
- Location: tests/ui/login.spec.js:3:1

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost/openemr/interface/login/login.php?site=default
Call log:
  - navigating to "http://localhost/openemr/interface/login/login.php?site=default", waiting until "load"

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - generic [ref=e6]:
    - heading "This site can’t be reached" [level=1] [ref=e7]
    - paragraph [ref=e8]:
      - strong [ref=e9]: localhost
      - text: refused to connect.
    - generic [ref=e10]:
      - paragraph [ref=e11]: "Try:"
      - list [ref=e12]:
        - listitem [ref=e13]: Checking the connection
        - listitem [ref=e14]:
          - link "Checking the proxy and the firewall" [ref=e15] [cursor=pointer]:
            - /url: "#buttons"
    - generic [ref=e16]: ERR_CONNECTION_REFUSED
  - generic [ref=e17]:
    - button "Reload" [ref=e19] [cursor=pointer]
    - button "Details" [ref=e20] [cursor=pointer]
```

# Test source

```ts
  1  | const { test, expect } = require("@playwright/test");
  2  | 
  3  | test("Pengujian Tampilan Halaman Login OpenEMR", async ({ page }) => {
> 4  |   await page.goto(
     |              ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost/openemr/interface/login/login.php?site=default
  5  |     "http://localhost/openemr/interface/login/login.php?site=default",
  6  |   );
  7  |   await expect(page.locator("#authUser")).toBeVisible();
  8  |   await expect(page.locator("#clearPass")).toBeVisible();
  9  |   await page.fill("#authUser", "admin");
  10 |   await page.fill("#clearPass", "pass");
  11 |   await page.click("#login-button");
  12 |   await expect(page).toHaveURL(/main_screen\.php/);
  13 | });
  14 | 
```