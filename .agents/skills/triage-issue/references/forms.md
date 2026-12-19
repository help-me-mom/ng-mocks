# Investigating form interactions

Use this checklist for reports about `ngMocks.change`, `ngMocks.touch`, value accessors, or mocked form bindings.
Read the current helpers and the closest form examples before you change behavior.
Angular versions differ in their framework internals and authoring APIs.

## Establish the actual connection

- Inspect the metadata and constructor of the original declaration. A CVA can provide `NG_VALUE_ACCESSOR`.
  It can also register itself through the local `NgControl.valueAccessor`.
  A `useExisting` alias for a UI token has a separate contract.
- Record what the host injector provides and which declaration each token resolves to.
  Identify whether the accessor is the rendered declaration or a forwarding proxy.
  Check the proxy target and callback registration. A non-null accessor alone does not show that edits reach the parent.
  A callable `__simulateChange` alone does not show this either.
- Identify which path the failing host uses. Distinguish native event handlers, CVA callbacks,
  model input/output pairs, and the helper's fallback for mocked bindings.
  An initial null value does not identify an immutable getter.
  A silent result does not prove that the native event fallback ran.
- For a named callback, compare [accessor host handlers](../../../../tests/ng-mocks-change/custom-host-callbacks.spec.ts)
  with [template listeners](../../../../tests/ng-mocks-change/explicit-callbacks.spec.ts).
  Check which handler receives the edit. Use `updateOn: 'blur'` to verify when Angular commits it.
- `DebugElement.listeners` omits native `addEventListener` handlers.
  Use the [local binding scan](../../../../libs/ng-mocks/src/lib/mock-helper/cva/func.find-bound-form-field.ts)
  for real and mocked signal fields. Provider tokens alone do not show that a directive is rendered and bound.
- For signal controls with [both touch outputs](../../../../tests/ng-mocks-change/signal-touch-outputs.spec.ts),
  check the field's subscription separately from template listeners. After a
  [directive override](../../../../tests/ng-mocks-change/signal-export-as.spec.ts), verify that the native
  control still receives its initial value and sends edits to the field.
  Preserve the distinct native-event and mock-state behaviors.
  See the [native regressions](../../../../tests/ng-mocks-change/signal-native.spec.ts).
- Since [Angular 22.2.3](https://github.com/angular/angular/commit/cc515b8b2331df643e7ff80915efc402bc97d3bb),
  native listener errors can reach `ErrorEvent` instead of `ErrorHandler`. Invoke registered listeners directly
  for intentional errors. Restore interception without changing the root-provider policy.
  See the [root-provider example](../../../../examples/TestSignalForms/root-providers.spec.ts).
- Angular signal forms also accept classic `value`/`valueChange` and `checked`/`checkedChange` pairs without signal metadata.
  Match public aliases on the same declaration. Prefer `value` if both pairs exist. Preserve registered CVA priority.
  See the [classic-pair regressions](../../../../tests/ng-mocks-change/classic-model-controls.spec.ts).
- Compare plain `TestBed`, explicitly kept dependencies, and intentionally mocked dependencies.
  Older Angular declarations type `NG_VALUE_ACCESSOR` as one accessor. Check the
  [returned array](../../../../tests/control-value-accessor-form-control/test.spec.ts) with `Array.isArray` before indexing it.
  Decide which forms infrastructure to keep separately from whether the custom child is real or mocked.
  Keep the required root services when you test actual Angular behavior.

## Reproduce the contract with own declarations

Read the existing Material or other integration suites to understand how the library works.
Use small repository-owned components or directives in the appropriate issue suite.
Reproduce the relevant constructor, prototype CVA methods, providers, aliases, and parent bindings.
Do not install the UI library in core or spread targets.

Use inline assertions for the relevant parts of the observed connection.

- Check that class and UI-token lookups select the intended rendered instance.
  Assert that lookup uses neither ancestor nor sibling hosts.
- Check that initial and later parent values reach the connected child. Check that a child edit updates the intended parent once.
- Check that a touch with no pending edit preserves the value. Check that a pristine touch does not create an edit.
  For a pending edit, check the configured commit policy. A blur can apply the pending edit.
  Check dirty state, deferred updates, and forwarding of the disabled state if the failure mechanism can affect them.
- Check the native DOM preconditions before you dispatch the event. Check the resulting bindings after change detection.
  Dispatch can drain mutation callbacks in zoned runners. The pre-event DOM can change before an explicit `detectChanges()`.
  See the [native select example](../../../../examples/TestSignalForms/native-multiple-select.spec.ts).
- Preserve Angular's precedence for default, built-in, and custom accessors. Genuine duplicate custom candidates must still fail.
  Selecting the first provider does not preserve accessor categories.
- Check that a registered mock proxy keeps its connection and does not fall back to another binding.
  Preserve the existing native-event path and explicit callback selection for real controls.
  Unregistered proxy callbacks must not silently consume an interaction. Do not call `__simulateChange` only because the method exists.

Gate each fixture at the actual introduction boundary for its API.
For internal resolver and proxy branches, use source unit coverage with compiled Angular spread regressions
when the runbook requires both.
Passing related cases do not reproduce the reporter's exact diagnostics. A failure with a different setup does not reproduce them either.

## Keep mock behavior and real forms distinct

A helper can update a real control or field in a mocked binding without recreating the full Angular connection.
State each supported outcome separately. Distinguish value and state writes, deferred updates, touch,
native DOM synchronization, and parent-to-child updates.
Do not infer one outcome from another. Keep real form directives if the test needs Angular's actual connection.
Also keep them if the test needs validation from a host-provided CVA or directive.
A real field in a mocked binding can still apply its own schema validation.

Check the current API and preservation tests before you change the accepted payloads.
For native checkboxes and radio options, boolean helper arguments control the checked state.
This applies even when the element has its own option value. A custom CVA or group host can exchange its model value.
Do not extend native boolean handling to all hosts.
Review `null`, `undefined`, arrays, and option selection only when relevant to the affected path.

Change validator behavior in a value-interaction fix only if both the report and the authorized scope require it.
Record distinct confirmed defects separately. For an unreproduced report, describe the evidence and the missing reproduction context.
Do not claim a fix or add speculative changes.

## Starting points

- For callback routing and fallbacks, see [Accessor lookup](../../../../libs/ng-mocks/src/lib/mock-helper/cva/func.get-vca.ts),
  [change](../../../../libs/ng-mocks/src/lib/mock-helper/cva/mock-helper.change.ts), and
  [touch](../../../../libs/ng-mocks/src/lib/mock-helper/cva/mock-helper.touch.ts).
- For forwarding and accessor categories, see the [CVA proxy](../../../../libs/ng-mocks/src/lib/common/mock-control-value-accessor-proxy.ts)
  and [provider cloning](../../../../libs/ng-mocks/src/lib/mock/clone-providers.ts).
- For existing names, explanatory comments, and setup with real or mocked dependencies, see
  [MockForms](../../../../examples/MockForms), [MockReactiveForms](../../../../examples/MockReactiveForms), and
  [MockFormBindings](../../../../examples/MockFormBindings).
- See [TestSignalForms](../../../../examples/TestSignalForms) for binding selectors, native, CVA, and model hosts,
  and callable field-tree parameters. Use the API docs and these executable cases as the maintained behavior reference.
