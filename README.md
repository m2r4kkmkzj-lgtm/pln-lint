# PLN Lint

A local, read-only validator for the MSFS 2024 EFB flight-plan format. It checks common structural mistakes before importing a file or shipping an exporter. It does not validate navdata, guarantee acceptance by the simulator, or perform checks for real-world navigation. No simulator, account, network or third-party dependency is needed.

## Run
PowerShell 7 or later:
```powershell
pwsh -NoProfile -File ./Test-Pln.ps1 ./examples/Example.pln
pwsh -NoProfile -File ./Test-Pln.ps1 ./examples/Example.pln -Json
pwsh -NoProfile -File ./tests/Smoke.ps1
```

Pass additional paths as an array when invoking from PowerShell. Exit 0: no errors; exit 1: at least one error; exit 2: warnings with `-Strict`, no errors. Text and JSON include findings per file; neither mode writes to inputs. The syntax baseline is the [Microsoft MSFS 2024 SDK documentation](https://docs.flightsimulator.com/msfs2024/retail/content-configuration/mission-xml-files/efb-flight-plan-xml-pln-file-properties/). The example is illustrative, not simulator-qualified.

## Status
Initial version. Fixtures exercise supported checks; simulator interoperability with exported plans is not yet certified. For a bug report, share the affected rule and a minimal anonymized example. Do not attach real-world flight plans or private logs. Licensed under MIT; see [LICENSE](LICENSE).
