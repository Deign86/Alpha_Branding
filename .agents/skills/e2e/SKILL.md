---
name: e2e
description: Writes, runs and debugs the end-to-end tests of Alpha Branding Studio, which drive the real window on Windows with FlaUI, and runs the branding engine checks on a Mac. Use when asked for end-to-end, UI or window tests, to check a change in the running app, before calling a change to the window, the import, the branding or the export done, or when one of these tests fails.
---

# End-to-end tests

A person picks photos, sees them, applies the branding, and saves the result. An end-to-end test starts the built program,
does that through the same buttons, and checks what the person sees.

| Where | What it drives | Runs on |
| --- | --- | --- |
| `tests/Alpha.Branding.Tests/UiAutomationTests.cs` | The real window, through FlaUI and Windows UI Automation | Windows |
| `macos/test.sh` | The Mac engine: generated photos and videos in, output pixels checked | A Mac |

The other files in `tests/` test one class at a time. The Mac window has no window tests: check a change to it by hand, and
say so.

## Pick the job

- **Check a change:** run the tests of what you changed, then the whole suite once.
- **New screen, button or flow:** add a test to `UiAutomationTests.cs`. Read two existing tests first and copy their shape.
- **A bug:** write the test that fails because of it, watch it fail, then fix the bug.
- **A failed test:** go to "Fixing a failed test".
- **A change to the output image or video:** it has to match on both systems. Change the engine test in `tests/` and the check
  in `macos/Tests/EngineCheck.swift` together.

## Run

On Windows, from the top of the repository, with the .NET 8 SDK and a signed-in desktop (a window has to open):

```powershell
dotnet build Alpha_Branding.sln --configuration Release
dotnet test Alpha_Branding.sln --configuration Release --no-build --filter "FullyQualifiedName~UiAutomationTests"
dotnet test Alpha_Branding.sln --configuration Release --no-build --filter "FullyQualifiedName~PortraitPairDetection"
dotnet test Alpha_Branding.sln --configuration Release --no-build
```

The lines are: build, every window test, one test by name, everything. Build again after each change: the tests start the
built `Alpha.Branding.exe`, not the source. Leave the mouse and keyboard alone while they run.

On a Mac: `macos/test.sh`, then `macos/build.sh`.

On neither, push the branch and open a pull request. The `build-test` check runs every Windows test and `macos` runs the
engine checks. Say that CI ran them, not you.

## Writing a test

1. **Start with made-up pictures.** `CreateTestImages` draws one landscape and two portraits into a temporary folder. Never use
   a real listing's photos. Give the files to the program as arguments:
   `Application.Launch(appPath, $"\"{landscape}\"")`.
2. **Get the window** with `GetAppMainWindow`, which waits for it.
3. **Find controls by AutomationId**, `cf.ByAutomationId("ApplyBrandingButton")`, never by position. A new control gets its
   `AutomationProperties.AutomationId` in the XAML, and a name a screen reader can say.
4. **Act through the control:** `Invoke()` a button, set `Text` on a box, set `IsChecked` or `Select()` a choice. These work on
   a locked or busy desktop where a mouse click misses.
5. **Wait for the result, not for time:** `Retry.WhileNull` or `Retry.WhileFalse` with a limit, then assert `Success`. Some
   older tests still have a `Thread.Sleep`; don't add another.
6. **Assert what the person sees:** the status line, the number of results, the preview, the name of the file. "The button
   exists" is not a flow.
7. **Always close and clean up**, in `finally`: `CloseAppSafely(app, automation)`, which also answers the unsaved-edits question,
   then delete the temporary folder.

Window tests run one at a time, because they share the desktop. Keep them in this class.

## Fixing a failed test

1. Read the assertion and its line. On a pull request: the `build-test` log, step "Test".
2. Decide which is wrong, the program or the test. Start the program and do the same steps by hand.
3. The usual causes:
   - *`Alpha.Branding.exe was not found`*: build first, in the same configuration.
   - *A control is null*: it is in another window (search from `automation.GetDesktop()`), it is not shown yet (wait for it), or
     its AutomationId changed.
   - *The run hangs at the end*: a dialog kept the program open. Close it in the test, then use `CloseAppSafely`.
   - *It passes alone and fails in the suite*: an earlier test left a window or a file behind.
4. Fix the cause and run that test, then the suite once.

After three attempts that don't work, stop and say what fails and what you tried.

## Rules

- A flaky test is a bug. Never skip it, make its limit longer without knowing why, or run it again until it passes.
- Never change what a test expects only to make it pass. If the behaviour changed on purpose, say so in the pull request.
- No network, no update installed, no file written outside the temporary folder.
- `tools/Run-FlaUiMcpE2E.ps1` is an optional walk through the window for an agent on a Windows computer that has FlaUI MCP in
  `tools/flaui-mcp/` (not in git). It doesn't replace the tests, and CI doesn't run it.
- Report the exact command and the counts, and name what you could not run.
