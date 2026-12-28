# [14.19.0](https://github.com/help-me-mom/ng-mocks/compare/v14.18.7...v14.19.0) (2026-12-28)

### Bug Fixes

* correct provider reuse, stub isolation, directive lookups and form events ([#15845](https://github.com/help-me-mom/ng-mocks/issues/15845)) ([a1c45e6](https://github.com/help-me-mom/ng-mocks/commit/a1c45e639d0561092a6d13806571de49a5ec12c9))
* honor provider overrides and preserve styling, route data and spy updates ([#15938](https://github.com/help-me-mom/ng-mocks/issues/15938)) ([1c207fd](https://github.com/help-me-mom/ng-mocks/commit/1c207fd70f96d50ea1898a905213ce24c0eedddb))
* isolate injected mocks and preserve bindings, provider order and cache behavior ([#15827](https://github.com/help-me-mom/ng-mocks/issues/15827)) ([615d1d1](https://github.com/help-me-mom/ng-mocks/commit/615d1d117aec6f4ffbbc03175f6fe55f6aea3878))
* isolate providers and preserve copied bindings, injector lookups and pointer events ([#15892](https://github.com/help-me-mom/ng-mocks/issues/15892)) ([f6f9c04](https://github.com/help-me-mom/ng-mocks/commit/f6f9c04a217bdf29508c942af2335507c8bbac59))
* isolate render factories and refresh cached provider values ([#15843](https://github.com/help-me-mom/ng-mocks/issues/15843)) ([edff87f](https://github.com/help-me-mom/ng-mocks/commit/edff87fcfef1e24b491b5c69da702dc1b5f969de))
* **MockBuilder:** honor global root provider defaults ([#15808](https://github.com/help-me-mom/ng-mocks/issues/15808)) ([a8cb358](https://github.com/help-me-mom/ng-mocks/commit/a8cb3586272fb3c9b77e1387e9d7a4138bf06b6e))
* **MockBuilder:** isolate global policies across cached builds ([#15809](https://github.com/help-me-mom/ng-mocks/issues/15809)) ([359fc4a](https://github.com/help-me-mom/ng-mocks/commit/359fc4a326e0fa71baab58e8ff03e17e63653312))
* **MockBuilder:** preserve provider choices across cached builds and injectors ([#15820](https://github.com/help-me-mom/ng-mocks/issues/15820)) ([5441b6b](https://github.com/help-me-mom/ng-mocks/commit/5441b6b731a40e85d5b7c8c9d7bf970b9f75dc7b))
* **MockModule:** align re-exports and class providers with imported declarations [#15764](https://github.com/help-me-mom/ng-mocks/issues/15764) ([#15815](https://github.com/help-me-mom/ng-mocks/issues/15815)) ([29026fc](https://github.com/help-me-mom/ng-mocks/commit/29026fc9f292c28cc65bf400706175e2439cf42c))
* **MockModule:** isolate cached dependency resolutions across tests [#15749](https://github.com/help-me-mom/ng-mocks/issues/15749) ([#15763](https://github.com/help-me-mom/ng-mocks/issues/15763)) ([8c84cb5](https://github.com/help-me-mom/ng-mocks/commit/8c84cb50165780f43a6a0195b103f99f59334d38))
* preserve active providers, render bindings and form callbacks ([#15930](https://github.com/help-me-mom/ng-mocks/issues/15930)) ([dec764e](https://github.com/help-me-mom/ng-mocks/commit/dec764edbaeb6a98b4ec92f109ecc10657e7866c))
* preserve Angular provider scope, form events, view queries and TestBed reuse ([#15961](https://github.com/help-me-mom/ng-mocks/issues/15961)) ([1147c0d](https://github.com/help-me-mom/ng-mocks/commit/1147c0d06b8e8aac13577a5120562c85b31dcce4))
* preserve inherited bindings, provider scope and token lookup results ([#15837](https://github.com/help-me-mom/ng-mocks/issues/15837)) ([4fc6a08](https://github.com/help-me-mom/ng-mocks/commit/4fc6a08cee61ac899c19d3d9c2a925cd088bea77))
* preserve inherited outputs, local provider aliases and form listeners ([#15901](https://github.com/help-me-mom/ng-mocks/issues/15901)) ([01fcc0d](https://github.com/help-me-mom/ng-mocks/commit/01fcc0dab3bd0dc15f7d6b0f80de7efec6dc00d4))
* preserve input aliases, spy factories, string tokens and label clicks ([#15856](https://github.com/help-me-mom/ng-mocks/issues/15856)) ([f9c11f5](https://github.com/help-me-mom/ng-mocks/commit/f9c11f5520f29aac5eabacfa24a8532c61a472ad))
* preserve mixed package state, injector cleanup, control clicks and container output ([#15854](https://github.com/help-me-mom/ng-mocks/issues/15854)) ([45a013b](https://github.com/help-me-mom/ng-mocks/commit/45a013be6354d0022eb6cdfda35814e37f1dd96f))
* preserve module overrides, form listeners, live bindings and custom spy settings ([#15929](https://github.com/help-me-mom/ng-mocks/issues/15929)) ([191e9a9](https://github.com/help-me-mom/ng-mocks/commit/191e9a9d9995b3ef2335fb556889c0467ebfca53))
* preserve module overrides, local aliases, form listeners and render bindings ([#15897](https://github.com/help-me-mom/ng-mocks/issues/15897)) ([45ec55f](https://github.com/help-me-mom/ng-mocks/commit/45ec55f3a76f330156d1637f5efb4eb46bf09a88))
* preserve module overrides, provider aliases and local mock callbacks ([#15902](https://github.com/help-me-mom/ng-mocks/issues/15902)) ([26c7abf](https://github.com/help-me-mom/ng-mocks/commit/26c7abfb6047069ba5056f6a2dca916ace14c7bd))
* preserve nested provider order, local lookups and copied accessors ([#15894](https://github.com/help-me-mom/ng-mocks/issues/15894)) ([b270da1](https://github.com/help-me-mom/ng-mocks/commit/b270da16d4a920f1b76b113f5ebd93d294fe0a8e))
* preserve projected lookups, provider choices and live mock bindings ([#15869](https://github.com/help-me-mom/ng-mocks/issues/15869)) ([1425fbc](https://github.com/help-me-mom/ng-mocks/commit/1425fbca2dc4dc8407d8c1125d67a225dd5dd3da))
* preserve provider choices and mock edits across overrides and resets ([#15927](https://github.com/help-me-mom/ng-mocks/issues/15927)) ([3467f62](https://github.com/help-me-mom/ng-mocks/commit/3467f62f7ced94cfe7dcb1dc0056900d3553042d))
* preserve provider choices, bindings and fixture lifetimes across Angular tests ([#15822](https://github.com/help-me-mom/ng-mocks/issues/15822)) ([627d3ae](https://github.com/help-me-mom/ng-mocks/commit/627d3ae29efbd67e4e9bd4396dbabe0f907a1ea4))
* preserve provider choices, host bindings and template lookups in Angular tests ([#15834](https://github.com/help-me-mom/ng-mocks/issues/15834)) ([d7520c3](https://github.com/help-me-mom/ng-mocks/commit/d7520c31a1bec8f8fbfef4fd835de0c2ef6e4e9e))
* preserve provider choices, method aliases and shared output values ([#15872](https://github.com/help-me-mom/ng-mocks/issues/15872)) ([a487167](https://github.com/help-me-mom/ng-mocks/commit/a487167ec6c985bf347baed4a45389db32afc096))
* preserve provider choices, render bindings, outlet lookups and event defaults ([#15879](https://github.com/help-me-mom/ng-mocks/issues/15879)) ([cf3cd2b](https://github.com/help-me-mom/ng-mocks/commit/cf3cd2b3f1f461c5b7405c7323850f14c6c63c7d))
* preserve provider identity, host bindings and projected views across Angular tests ([#15824](https://github.com/help-me-mom/ng-mocks/issues/15824)) ([e98eed3](https://github.com/help-me-mom/ng-mocks/commit/e98eed35bb0c987d380926d45e3167b8e9b52e7f))
* preserve provider order, binding overrides and selected values in Angular tests ([#15833](https://github.com/help-me-mom/ng-mocks/issues/15833)) ([0d98065](https://github.com/help-me-mom/ng-mocks/commit/0d98065f7cfdbb10b1e5a2b162d4859b45c14346))
* preserve provider order, mock overrides and bindings across test runs ([#15828](https://github.com/help-me-mom/ng-mocks/issues/15828)) ([dccfe1f](https://github.com/help-me-mom/ng-mocks/commit/dccfe1f9bf9af2dddb452349a18e1587389f25ab))
* preserve provider scope, binding precedence and render callbacks ([#15838](https://github.com/help-me-mom/ng-mocks/issues/15838)) ([c2a17f6](https://github.com/help-me-mom/ng-mocks/commit/c2a17f6be52e1d90010ec44323634408cdf385d3))
* preserve provider scope, inherited bindings and embedded view identity ([#15836](https://github.com/help-me-mom/ng-mocks/issues/15836)) ([772963a](https://github.com/help-me-mom/ng-mocks/commit/772963a84cf34b6d7af74c7d9742166a422da315))
* preserve provider scope, inherited bindings and native control behavior ([#15896](https://github.com/help-me-mom/ng-mocks/issues/15896)) ([999b97d](https://github.com/help-me-mom/ng-mocks/commit/999b97dcf483c1ebc48bb0840bbd760d869b4fa5))
* preserve provider scope, inherited options and Angular event behavior ([#15935](https://github.com/help-me-mom/ng-mocks/issues/15935)) ([73210fd](https://github.com/help-me-mom/ng-mocks/commit/73210fdcacb909ee0898a6f3a6ba7f8987ccbf75))
* preserve provider scope, module order and fixture behavior across builds ([#15821](https://github.com/help-me-mom/ng-mocks/issues/15821)) ([250ab14](https://github.com/help-me-mom/ng-mocks/commit/250ab142a14a28ea2078fd1ecb7294b69d78a6c5))
* preserve provider scope, pipe names, output values, accessors and form callbacks ([#15851](https://github.com/help-me-mom/ng-mocks/issues/15851)) ([6ce6d20](https://github.com/help-me-mom/ng-mocks/commit/6ce6d2046a5496591a413cfa2ae604e80a453d91))
* preserve provider scope, radio options and output handlers ([#15860](https://github.com/help-me-mom/ng-mocks/issues/15860)) ([5b57bdc](https://github.com/help-me-mom/ng-mocks/commit/5b57bdcac2bf96cb1a2569ad034bda1513f1a7ba))
* preserve provider scope, render targets and public helper behavior ([#15934](https://github.com/help-me-mom/ng-mocks/issues/15934)) ([6f907d6](https://github.com/help-me-mom/ng-mocks/commit/6f907d65bc7aff9df5c731af4e19ad4b95c9a2bd))
* preserve provider scopes, form listeners and shared module behavior ([#15951](https://github.com/help-me-mom/ng-mocks/issues/15951)) ([bb6fdc4](https://github.com/help-me-mom/ng-mocks/commit/bb6fdc4c0e4f3cd98da775831008f18b98fa8f70))
* preserve provider selection, native callbacks and nested mock bindings ([#15859](https://github.com/help-me-mom/ng-mocks/issues/15859)) ([bc65b25](https://github.com/help-me-mom/ng-mocks/commit/bc65b252c94cf75cac3725e39160b06859a89b78))
* preserve provider selections, shared input updates and form callbacks ([#15871](https://github.com/help-me-mom/ng-mocks/issues/15871)) ([f9fbebe](https://github.com/help-me-mom/ng-mocks/commit/f9fbebe0ef986621dabe27e4e0489f717fe2867e))
* preserve provider state, render bindings and event targets ([#15841](https://github.com/help-me-mom/ng-mocks/issues/15841)) ([6d143ea](https://github.com/help-me-mom/ng-mocks/commit/6d143ea0c7a4b58867022c516530087f53f80295))
* preserve scoped providers, scheduled setters and native event defaults ([#15893](https://github.com/help-me-mom/ng-mocks/issues/15893)) ([dfbe4d2](https://github.com/help-me-mom/ng-mocks/commit/dfbe4d2834f3c94685600b60d23bdec340a46c5b))
* preserve shared provider identity, form callbacks and render bindings ([#15868](https://github.com/help-me-mom/ng-mocks/issues/15868)) ([1003da4](https://github.com/help-me-mom/ng-mocks/commit/1003da44955ac10ccef5bac8c7522c62d0f5ed1f))
* preserve shared provider values and respect Angular binding visibility ([#15842](https://github.com/help-me-mom/ng-mocks/issues/15842)) ([31873db](https://github.com/help-me-mom/ng-mocks/commit/31873db263b13336fb1396965ad0fbaadc49dc6d))
* preserve shared providers, render bindings, container text and native input events ([#15848](https://github.com/help-me-mom/ng-mocks/issues/15848)) ([5ef8973](https://github.com/help-me-mom/ng-mocks/commit/5ef8973a330a387f5a73f8b27c13b01672971abb))
* refresh cached declarations and preserve bindings, node lookups and event payloads ([#15877](https://github.com/help-me-mom/ng-mocks/issues/15877)) ([0437e52](https://github.com/help-me-mom/ng-mocks/commit/0437e5297990a9eb4e68f37d2d795ce2d6980fd6))
* refresh cached dependencies and preserve rendered views, signals and stubs ([#15846](https://github.com/help-me-mom/ng-mocks/issues/15846)) ([3f968b3](https://github.com/help-me-mom/ng-mocks/commit/3f968b329d4da1147c0019a3083968b362dc420c))
* refresh cached providers and preserve embedded lookups and bound stubs ([#15873](https://github.com/help-me-mom/ng-mocks/issues/15873)) ([4f2dc25](https://github.com/help-me-mom/ng-mocks/commit/4f2dc25773f34c870f4397b99b7f26b7e6675a3f))
* refresh cached providers and preserve template lookups, bindings and media events ([#15878](https://github.com/help-me-mom/ng-mocks/issues/15878)) ([9165d9c](https://github.com/help-me-mom/ng-mocks/commit/9165d9c7789dc76c313a6b4bc785ab1e1cfc3bde))
* refresh mock dependencies and resolve local aliases, binding pipes and templates ([#15847](https://github.com/help-me-mom/ng-mocks/issues/15847)) ([d3ccff3](https://github.com/help-me-mom/ng-mocks/commit/d3ccff3f56de609420c170f89cd3d2d5a054288b))
* refresh module wrappers and preserve outlet aliases and copied inputs ([#15875](https://github.com/help-me-mom/ng-mocks/issues/15875)) ([a6b7c09](https://github.com/help-me-mom/ng-mocks/commit/a6b7c091770842d2e1e2ff9959d473dbbedfaf1f))
* refresh render bindings and isolate cached providers and stubs ([#15844](https://github.com/help-me-mom/ng-mocks/issues/15844)) ([f75c609](https://github.com/help-me-mom/ng-mocks/commit/f75c6090b32d606f9205102b12479b9138df50ba))
* refresh scoped providers, preserve live input stubs and isolate pipe lookups ([#15870](https://github.com/help-me-mom/ng-mocks/issues/15870)) ([e16a92a](https://github.com/help-me-mom/ng-mocks/commit/e16a92a9cf3a23b24337f2b3dc933bc0a9d80c1e))
* resolve active standalone providers, cached spies and native events ([#15864](https://github.com/help-me-mom/ng-mocks/issues/15864)) ([77b624f](https://github.com/help-me-mom/ng-mocks/commit/77b624fc4ba7e6540ce2b1b2363140bcaf38ff36))
* resolve provider dependencies and preserve render bindings and token lookups ([#15857](https://github.com/help-me-mom/ng-mocks/issues/15857)) ([b496bde](https://github.com/help-me-mom/ng-mocks/commit/b496bde384a53db357022f865ed732ef1c05a93c))
* respect cache changes, zoneless bindings and native form behavior ([#15855](https://github.com/help-me-mom/ng-mocks/issues/15855)) ([0429047](https://github.com/help-me-mom/ng-mocks/commit/04290478cdfc857d1f95db14af1c0323a92d3a2c))
* respect provider aliases, factory receivers and render binding identity ([#15839](https://github.com/help-me-mom/ng-mocks/issues/15839)) ([ecaa992](https://github.com/help-me-mom/ng-mocks/commit/ecaa992731458bec0f422fbf0eced9127cdc3782))
* respect provider order, form control bindings and callable stubs ([#15858](https://github.com/help-me-mom/ng-mocks/issues/15858)) ([340b965](https://github.com/help-me-mom/ng-mocks/commit/340b9651351d87b0b53d8c0dfbaa8567a27a6f1d))
* respect provider scope, refresh factory mocks and preserve Angular bindings ([#15936](https://github.com/help-me-mom/ng-mocks/issues/15936)) ([85b0fe9](https://github.com/help-me-mom/ng-mocks/commit/85b0fe998d21adb7edc427cb940dfde55e7687e9))
* reuse forward references and preserve nested spies, clicks and HTML attributes ([#15865](https://github.com/help-me-mom/ng-mocks/issues/15865)) ([c549b40](https://github.com/help-me-mom/ng-mocks/commit/c549b40341b1acf0f2db65196eca3d3bfe2257be))
* reuse forward references and preserve scoped lookups, live bindings and shortcuts ([#15866](https://github.com/help-me-mom/ng-mocks/issues/15866)) ([64eccb7](https://github.com/help-me-mom/ng-mocks/commit/64eccb704d344097613cf54f038d0fd943e0fc10))
* scope kept providers and preserve native aliases and inherited bindings ([#15895](https://github.com/help-me-mom/ng-mocks/issues/15895)) ([dc530da](https://github.com/help-me-mom/ng-mocks/commit/dc530dac40dde7343bd6cca192b4d16156a8f60f))
* share mock state across package entries and preserve render, event and text values ([#15853](https://github.com/help-me-mom/ng-mocks/issues/15853)) ([ecd7f8e](https://github.com/help-me-mom/ng-mocks/commit/ecd7f8ea97637f5963a8e235b3fb78b4cbc54df4))
* skip destroyed fixtures and preserve mock identity and provider choices ([#15867](https://github.com/help-me-mom/ng-mocks/issues/15867)) ([2c11ea9](https://github.com/help-me-mom/ng-mocks/commit/2c11ea98211b4d7765b63bb4bb2bea520fdb3359))

### Features

* **MockBuilder:** configure root dependencies of kept declarations ([#15807](https://github.com/help-me-mom/ng-mocks/issues/15807)) ([a151508](https://github.com/help-me-mom/ng-mocks/commit/a1515082e5236d67773545ae1f4d5e6e7d87dbc4))

## [14.18.7](https://github.com/help-me-mom/ng-mocks/compare/v14.18.6...v14.18.7) (2026-12-06)

### Bug Fixes

* **TestBed:** preserve Angular validation of standalone declarations [#15736](https://github.com/help-me-mom/ng-mocks/issues/15736) ([#15740](https://github.com/help-me-mom/ng-mocks/issues/15740)) ([12e0ea2](https://github.com/help-me-mom/ng-mocks/commit/12e0ea2fe0cf06d9fa01222aa4a86fafae6577fc))
* **TestBed:** preserve the scope of nested mock imports [#15710](https://github.com/help-me-mom/ng-mocks/issues/15710) ([#15739](https://github.com/help-me-mom/ng-mocks/issues/15739)) ([d482a51](https://github.com/help-me-mom/ng-mocks/commit/d482a5111ed682e3c377678bc023e18ce74f81d8))

## [14.18.6](https://github.com/help-me-mom/ng-mocks/compare/v14.18.5...v14.18.6) (2026-11-08)


### Bug Fixes

* **ngMocks:** preserve recursive Service policies and provider recipes [#15478](https://github.com/help-me-mom/ng-mocks/issues/15478) ([#15479](https://github.com/help-me-mom/ng-mocks/issues/15479)) ([dc393a9](https://github.com/help-me-mom/ng-mocks/commit/dc393a9cbc1401f3bb7ad313041b7c3785001fb9))

## [14.18.5](https://github.com/help-me-mom/ng-mocks/compare/v14.18.4...v14.18.5) (2026-11-01)


### Bug Fixes

* **core:** recognize Service-decorated injectables [#15434](https://github.com/help-me-mom/ng-mocks/issues/15434) ([#15444](https://github.com/help-me-mom/ng-mocks/issues/15444)) ([67d5d06](https://github.com/help-me-mom/ng-mocks/commit/67d5d06f883249af20279febfe8ae8157e93f1b6))
* **TestBed:** retain supplied mock classes in mixed configurations [#15395](https://github.com/help-me-mom/ng-mocks/issues/15395) ([#15435](https://github.com/help-me-mom/ng-mocks/issues/15435)) ([3fa81ec](https://github.com/help-me-mom/ng-mocks/commit/3fa81ec73f6693f9a854e6ce5bf469700e6dc570))

## [14.18.4](https://github.com/help-me-mom/ng-mocks/compare/v14.18.3...v14.18.4) (2026-10-18)


### Bug Fixes

* **ngMocks:** preserve configured declaration mocks [#15340](https://github.com/help-me-mom/ng-mocks/issues/15340) ([#15343](https://github.com/help-me-mom/ng-mocks/issues/15343)) ([8bee613](https://github.com/help-me-mom/ng-mocks/commit/8bee613dbf436c67fc52e27e9e74d6dc5f227fa7))

## [14.18.3](https://github.com/help-me-mom/ng-mocks/compare/v14.18.2...v14.18.3) (2026-10-17)


### Bug Fixes

* **ngMocks:** skip non-mock fixture entries when reusing mocks ([#15340](https://github.com/help-me-mom/ng-mocks/issues/15340)) ([#15341](https://github.com/help-me-mom/ng-mocks/issues/15341)) ([4747108](https://github.com/help-me-mom/ng-mocks/commit/47471082f11d73a9b221be1af65e98619ec9b26b))

## [14.18.2](https://github.com/help-me-mom/ng-mocks/compare/v14.18.1...v14.18.2) (2026-10-16)


### Bug Fixes

* **ngMocks:** honor builder changes and declared selector bindings ([#15336](https://github.com/help-me-mom/ng-mocks/issues/15336)) ([9f23513](https://github.com/help-me-mom/ng-mocks/commit/9f23513259afbaff7ca21f2be7a3abd3404d3bb4))
* **ngMocks:** support native signal form listeners ([#15333](https://github.com/help-me-mom/ng-mocks/issues/15333)) ([8478bf7](https://github.com/help-me-mom/ng-mocks/commit/8478bf7f78e1b8292ff930d15956c9b629628751))


### Performance Improvements

* **ngMocks:** avoid repeated work in instance lookups ([#15337](https://github.com/help-me-mom/ng-mocks/issues/15337)) ([b1d0599](https://github.com/help-me-mom/ng-mocks/commit/b1d0599bb2a9b00eda2e98e5e34498741b6f2e4e))
* **ngMocks:** reduce redundant library discovery ([#15335](https://github.com/help-me-mom/ng-mocks/issues/15335)) ([3aeaa10](https://github.com/help-me-mom/ng-mocks/commit/3aeaa104a923c72ac989a3f0cbf3491753b5d0d3))

## [14.18.1](https://github.com/help-me-mom/ng-mocks/compare/v14.18.0...v14.18.1) (2026-09-18)


### Bug Fixes

* **forms:** support classic model control bindings [#15034](https://github.com/help-me-mom/ng-mocks/issues/15034) ([#15041](https://github.com/help-me-mom/ng-mocks/issues/15041)) ([5d5704a](https://github.com/help-me-mom/ng-mocks/commit/5d5704abb87ef44f28e7a2c0b1f3d12c7a673d01))

# [14.18.0](https://github.com/help-me-mom/ng-mocks/compare/v14.17.6...v14.18.0) (2026-09-15)


### Bug Fixes

* **core:** avoid caching failed declaration parses [#15024](https://github.com/help-me-mom/ng-mocks/issues/15024) ([#15025](https://github.com/help-me-mom/ng-mocks/issues/15025)) ([edff1fe](https://github.com/help-me-mom/ng-mocks/commit/edff1feb0499bdc3cbc39c456c1689b1d7836b37))
* **core:** preserve Angular effect and render managers [#14896](https://github.com/help-me-mom/ng-mocks/issues/14896) ([#14903](https://github.com/help-me-mom/ng-mocks/issues/14903)) ([0a40bb8](https://github.com/help-me-mom/ng-mocks/commit/0a40bb85fb2cfe97cff9e0a4eb34730ce1324d41))
* **forms:** preserve mocked value accessor categories [#15031](https://github.com/help-me-mom/ng-mocks/issues/15031) ([#15036](https://github.com/help-me-mom/ng-mocks/issues/15036)) ([04bf63b](https://github.com/help-me-mom/ng-mocks/commit/04bf63bb437f3fd6f32f6da62da9920d1321bbaa))
* **forms:** use binding fallbacks for unregistered accessors [#15032](https://github.com/help-me-mom/ng-mocks/issues/15032) ([#15037](https://github.com/help-me-mom/ng-mocks/issues/15037)) ([e05de88](https://github.com/help-me-mom/ng-mocks/commit/e05de88e06226a1b92d95af0f38751a619c55562))
* initialize outputs on host-bound members [#15007](https://github.com/help-me-mom/ng-mocks/issues/15007) ([#15019](https://github.com/help-me-mom/ng-mocks/issues/15019)) ([f909f79](https://github.com/help-me-mom/ng-mocks/commit/f909f79ee655a9b0323103c8199d90a567db8f49))
* isolate inherited nonconfigurable Angular definitions [#14914](https://github.com/help-me-mom/ng-mocks/issues/14914) ([#14944](https://github.com/help-me-mom/ng-mocks/issues/14944)) ([b745086](https://github.com/help-me-mom/ng-mocks/commit/b745086a0859b36d10a0fe4c541d188037ceab7a))
* mock components from queried containers [#14910](https://github.com/help-me-mom/ng-mocks/issues/14910) ([#14939](https://github.com/help-me-mom/ng-mocks/issues/14939)) ([58cb2f7](https://github.com/help-me-mom/ng-mocks/commit/58cb2f7a631a13f4b3fe9a54c3cea95f68d61dc6))
* **MockBuilder:** preserve kept root provider recipes [#14917](https://github.com/help-me-mom/ng-mocks/issues/14917) ([#14950](https://github.com/help-me-mom/ng-mocks/issues/14950)) ([b030fe5](https://github.com/help-me-mom/ng-mocks/commit/b030fe5c9683a39a43f6a76cd60a9487a0d2cf14))
* **MockBuilder:** preserve replacements across shared and cyclic values [#14927](https://github.com/help-me-mom/ng-mocks/issues/14927) ([#14959](https://github.com/help-me-mom/ng-mocks/issues/14959)) ([a4d647b](https://github.com/help-me-mom/ng-mocks/commit/a4d647b8d72f501ab0863dffa0f7dd3a740beab2))
* **MockBuilder:** preserve runtime dependency policies [#14899](https://github.com/help-me-mom/ng-mocks/issues/14899) ([#14906](https://github.com/help-me-mom/ng-mocks/issues/14906)) ([be2418b](https://github.com/help-me-mom/ng-mocks/commit/be2418bf4f7f425f7024011875b14469b4b35cca))
* **MockBuilder:** propagate asynchronous compilation failures [#15004](https://github.com/help-me-mom/ng-mocks/issues/15004) ([#15018](https://github.com/help-me-mom/ng-mocks/issues/15018)) ([a41eae7](https://github.com/help-me-mom/ng-mocks/commit/a41eae7e4f5e1bb68effee9622f54828f21f9b29))
* **MockBuilder:** respect parent-only runtime injection [#14900](https://github.com/help-me-mom/ng-mocks/issues/14900) ([#14907](https://github.com/help-me-mom/ng-mocks/issues/14907)) ([54f7424](https://github.com/help-me-mom/ng-mocks/commit/54f7424edbc745f721d89f4107334a9f8c5da943))
* **MockBuilder:** retain JIT root provider recipes [#14949](https://github.com/help-me-mom/ng-mocks/issues/14949) ([#14992](https://github.com/help-me-mom/ng-mocks/issues/14992)) ([4170bcc](https://github.com/help-me-mom/ng-mocks/commit/4170bcc430d95e001c92309cb12f7c7dfb043dc1))
* **MockBuilder:** retain providers across repeated module imports [#14929](https://github.com/help-me-mom/ng-mocks/issues/14929) ([#14961](https://github.com/help-me-mom/ng-mocks/issues/14961)) ([bce55d6](https://github.com/help-me-mom/ng-mocks/commit/bce55d6e0241bc8ea3befb092442d8d90b935e3e))
* **MockInstance:** handle every supported member key [#14997](https://github.com/help-me-mom/ng-mocks/issues/14997) ([#15009](https://github.com/help-me-mom/ng-mocks/issues/15009)) ([4bc9f83](https://github.com/help-me-mom/ng-mocks/commit/4bc9f830478338dc74a142ef33a7f142711a7976))
* **MockInstance:** ignore absent optional initializers [#15008](https://github.com/help-me-mom/ng-mocks/issues/15008) ([#15016](https://github.com/help-me-mom/ng-mocks/issues/15016)) ([c1c43f1](https://github.com/help-me-mom/ng-mocks/commit/c1c43f14b748aa336a18045c5184eb22078963ff))
* **MockRender:** apply overrides to render middleware [#14945](https://github.com/help-me-mom/ng-mocks/issues/14945) ([#14983](https://github.com/help-me-mom/ng-mocks/issues/14983)) ([7ac912a](https://github.com/help-me-mom/ng-mocks/commit/7ac912a530d0a04ad730222375c52f3ecf514149))
* **MockRender:** preserve aliased signal input bindings [#14894](https://github.com/help-me-mom/ng-mocks/issues/14894) ([#14901](https://github.com/help-me-mom/ng-mocks/issues/14901)) ([1a70145](https://github.com/help-me-mom/ng-mocks/commit/1a70145b0d3efcd05c1b338d321580953f64ff99))
* **MockRender:** preserve inherited metadata and model output bindings [#14839](https://github.com/help-me-mom/ng-mocks/issues/14839) ([#14880](https://github.com/help-me-mom/ng-mocks/issues/14880)) ([564e723](https://github.com/help-me-mom/ng-mocks/commit/564e723b0a677dac8939490a5bcf64c4d06a479c))
* **MockRender:** preserve middleware change detection [#14915](https://github.com/help-me-mom/ng-mocks/issues/14915) ([#14946](https://github.com/help-me-mom/ng-mocks/issues/14946)) ([d45c47f](https://github.com/help-me-mom/ng-mocks/commit/d45c47fc3c1b1736ed80f75d9eea87f0241a657c))
* **MockRender:** preserve wrapper cache section boundaries [#14998](https://github.com/help-me-mom/ng-mocks/issues/14998) ([#15010](https://github.com/help-me-mom/ng-mocks/issues/15010)) ([12eedd5](https://github.com/help-me-mom/ng-mocks/commit/12eedd5a45dc2e7ec85e9e9ae47d2be24e5413bb))
* **MockRender:** schedule zoneless wrapper and template updates [#14898](https://github.com/help-me-mom/ng-mocks/issues/14898) ([#14905](https://github.com/help-me-mom/ng-mocks/issues/14905)) ([7e20b2d](https://github.com/help-me-mom/ng-mocks/commit/7e20b2d951c0fec0fce0427a66886633bf34925e))
* **MockService:** cache function mocks without invoking them [#14928](https://github.com/help-me-mom/ng-mocks/issues/14928) ([#14960](https://github.com/help-me-mom/ng-mocks/issues/14960)) ([fe60b26](https://github.com/help-me-mom/ng-mocks/commit/fe60b26d83df5c017d5b633accd32ea2afd06c1e))
* **MockService:** include symbol members in generated mocks [#14999](https://github.com/help-me-mom/ng-mocks/issues/14999) ([#15011](https://github.com/help-me-mom/ng-mocks/issues/15011)) ([cd0ec5f](https://github.com/help-me-mom/ng-mocks/commit/cd0ec5f897f5085c468bb73f5fb68fc318865e14))
* **MockService:** mock objects using their actual prototypes [#15003](https://github.com/help-me-mom/ng-mocks/issues/15003) ([#15015](https://github.com/help-me-mom/ng-mocks/issues/15015)) ([6b2bda1](https://github.com/help-me-mom/ng-mocks/commit/6b2bda1de4d074321f587305db617a7c00d2767a))
* **MockService:** mock own accessors without invoking them [#14916](https://github.com/help-me-mom/ng-mocks/issues/14916) ([#14948](https://github.com/help-me-mom/ng-mocks/issues/14948)) ([44042bf](https://github.com/help-me-mom/ng-mocks/commit/44042bfeab9813ffdb5f7f44ca690b8de9512b0a))
* **MockService:** preserve nearest prototype member kinds [#15002](https://github.com/help-me-mom/ng-mocks/issues/15002) ([#15014](https://github.com/help-me-mom/ng-mocks/issues/15014)) ([4216506](https://github.com/help-me-mom/ng-mocks/commit/4216506b852a59e3f6c3d329a22ca194fd776b17))
* **ngMocks.change:** handle native form control values [#14985](https://github.com/help-me-mom/ng-mocks/issues/14985) ([#14991](https://github.com/help-me-mom/ng-mocks/issues/14991)) ([39b879e](https://github.com/help-me-mom/ng-mocks/commit/39b879ede4dea30e2b28ae84a9dca8b780e34ad8))
* **ngMocks.change:** recognize _controlValueAccessorChangeFn [#15030](https://github.com/help-me-mom/ng-mocks/issues/15030) ([#15035](https://github.com/help-me-mom/ng-mocks/issues/15035)) ([f428970](https://github.com/help-me-mom/ng-mocks/commit/f4289703f8b5c58b8887587fb177194627a6ae29))
* **ngMocks.guts:** retain repeated module wrapper providers [#15000](https://github.com/help-me-mom/ng-mocks/issues/15000) ([#15012](https://github.com/help-me-mom/ng-mocks/issues/15012)) ([95bcdac](https://github.com/help-me-mom/ng-mocks/commit/95bcdac0928d06fb96fa28c1e9c7c95435cf519f))
* **ngMocks:** handle signal form changes and touches [#14909](https://github.com/help-me-mom/ng-mocks/issues/14909) ([#14938](https://github.com/help-me-mom/ng-mocks/issues/14938)) ([b0e25ac](https://github.com/help-me-mom/ng-mocks/commit/b0e25ac6e5cc95ec3eb9fbfe8be3d100daccbcfd))
* **ngMocks:** isolate replayed declaration accessor values [#14924](https://github.com/help-me-mom/ng-mocks/issues/14924) ([7f3acce](https://github.com/help-me-mom/ng-mocks/commit/7f3accee73f7c259317b45d29f6654c244eb238d))
* **ngMocks:** preserve provider errors across lookup and pipe rendering [#14926](https://github.com/help-me-mom/ng-mocks/issues/14926) ([#14958](https://github.com/help-me-mom/ng-mocks/issues/14958)) ([fa6b573](https://github.com/help-me-mom/ng-mocks/commit/fa6b5736c2acbaf0f544f697d8a5424b41777ee7))
* **ngMocks:** resolve input queries against their declaring directives [#14923](https://github.com/help-me-mom/ng-mocks/issues/14923) ([#14955](https://github.com/help-me-mom/ng-mocks/issues/14955)) ([0aa9773](https://github.com/help-me-mom/ng-mocks/commit/0aa9773933b10e05d4e3f38ef6f9911df1a4b351))
* **ngMocks:** resolve remapped host inputs in older Ivy metadata [#14956](https://github.com/help-me-mom/ng-mocks/issues/14956) ([#14989](https://github.com/help-me-mom/ng-mocks/issues/14989)) ([4a7cb58](https://github.com/help-me-mom/ng-mocks/commit/4a7cb589182bc94622a2c8a7dab3482830d447bb))
* **providers:** retain multi semantics for mocked declarations [#15001](https://github.com/help-me-mom/ng-mocks/issues/15001) ([#15013](https://github.com/help-me-mom/ng-mocks/issues/15013)) ([3feea0e](https://github.com/help-me-mom/ng-mocks/commit/3feea0e32d4d6b331044ccbe5d848eda4ac3583f))
* respect child query and input metadata [#15006](https://github.com/help-me-mom/ng-mocks/issues/15006) ([#15017](https://github.com/help-me-mom/ng-mocks/issues/15017)) ([abb4a45](https://github.com/help-me-mom/ng-mocks/commit/abb4a458812476b45dc3444004e960f22e7938c6))
* restore metadata resolution state after failed mocks [#14911](https://github.com/help-me-mom/ng-mocks/issues/14911) ([#14940](https://github.com/help-me-mom/ng-mocks/issues/14940)) ([48c76f9](https://github.com/help-me-mom/ng-mocks/commit/48c76f99886d82dd15e40ce4fe19bfd54a58c737))
* **TestBed:** complete teardown cleanup after errors [#14912](https://github.com/help-me-mom/ng-mocks/issues/14912) ([#14942](https://github.com/help-me-mom/ng-mocks/issues/14942)) ([9525c63](https://github.com/help-me-mom/ng-mocks/commit/9525c63f547fec04b82a2ab7de29369cd1555401))
* **TestBed:** preserve mixed import order [#14937](https://github.com/help-me-mom/ng-mocks/issues/14937) ([#14970](https://github.com/help-me-mom/ng-mocks/issues/14970)) ([da9ad63](https://github.com/help-me-mom/ng-mocks/commit/da9ad6307dedcef155bd2c340d6a51232dbc24ba))
* **TestBed:** resolve cyclic imports and forward references [#14930](https://github.com/help-me-mom/ng-mocks/issues/14930) ([#14962](https://github.com/help-me-mom/ng-mocks/issues/14962)) ([6efc6a2](https://github.com/help-me-mom/ng-mocks/commit/6efc6a260d9354d4ab4ac56cfbd3bda42c522f8c))


### Features

* **forms:** support mocked signal form bindings [#15033](https://github.com/help-me-mom/ng-mocks/issues/15033) ([#15038](https://github.com/help-me-mom/ng-mocks/issues/15038)) ([16bfe8d](https://github.com/help-me-mom/ng-mocks/commit/16bfe8d98898a614df894df16700b8167999f601))
* **MockRender:** preserve selected callable params [#14913](https://github.com/help-me-mom/ng-mocks/issues/14913) ([#14943](https://github.com/help-me-mom/ng-mocks/issues/14943)) ([c2848d6](https://github.com/help-me-mom/ng-mocks/commit/c2848d6573b47aa66ed56915f2f96899584c2b4b))
* **ngMocks:** support signal model controls and correct native form updates ([#14941](https://github.com/help-me-mom/ng-mocks/issues/14941)) ([7ed90aa](https://github.com/help-me-mom/ng-mocks/commit/7ed90aa7da10782f7dfa01044a284a89a289ad93))

## [14.17.6](https://github.com/help-me-mom/ng-mocks/compare/v14.17.5...v14.17.6) (2026-09-10)


### Bug Fixes

* **MockRender:** preserve middleware signal inputs [#14839](https://github.com/help-me-mom/ng-mocks/issues/14839) ([#14853](https://github.com/help-me-mom/ng-mocks/issues/14853)) ([bb7f376](https://github.com/help-me-mom/ng-mocks/commit/bb7f376545800b05e69b9f3a9bf1ad3b36cbec6f))

## [14.17.5](https://github.com/help-me-mom/ng-mocks/compare/v14.17.4...v14.17.5) (2026-09-06)


### Bug Fixes

* **ContentChild:** preserve descendants and document content queries [#2437](https://github.com/help-me-mom/ng-mocks/issues/2437) ([#14811](https://github.com/help-me-mom/ng-mocks/issues/14811)) ([07acb78](https://github.com/help-me-mom/ng-mocks/commit/07acb782fe688ad71eb07cde9fe83eac693c62db))
* **core:** removing eval ([#14816](https://github.com/help-me-mom/ng-mocks/issues/14816)) ([c2cade5](https://github.com/help-me-mom/ng-mocks/commit/c2cade530a51372584ebcf4f9660dea485492362))


### Performance Improvements

* reduce runtime overhead during specs ([#14815](https://github.com/help-me-mom/ng-mocks/issues/14815)) ([6cd3bd8](https://github.com/help-me-mom/ng-mocks/commit/6cd3bd8e9ce84c82f26f1ee6cc96d39c2380c0d8))

## [14.17.4](https://github.com/help-me-mom/ng-mocks/compare/v14.17.3...v14.17.4) (2026-09-05)


### Bug Fixes

* **MockRender:** hide internal query state from snapshots [#14768](https://github.com/help-me-mom/ng-mocks/issues/14768) ([#14775](https://github.com/help-me-mom/ng-mocks/issues/14775)) ([e8928e0](https://github.com/help-me-mom/ng-mocks/commit/e8928e0bf90538b42e1c36d0e137d8845d351d7e))

## [14.17.3](https://github.com/help-me-mom/ng-mocks/compare/v14.17.2...v14.17.3) (2026-08-24)


### Bug Fixes

* **MockRender:** support readonly signal input bindings [#14692](https://github.com/help-me-mom/ng-mocks/issues/14692) ([#14693](https://github.com/help-me-mom/ng-mocks/issues/14693)) ([092dff9](https://github.com/help-me-mom/ng-mocks/commit/092dff9effbb03f698d32d6d4acd3379028d151e))

## [14.17.2](https://github.com/help-me-mom/ng-mocks/compare/v14.17.1...v14.17.2) (2026-08-17)


### Bug Fixes

* **TestBed:** respect explicit MockModule boundaries [#14653](https://github.com/help-me-mom/ng-mocks/issues/14653) ([#14654](https://github.com/help-me-mom/ng-mocks/issues/14654)) ([8c22ef6](https://github.com/help-me-mom/ng-mocks/commit/8c22ef641541b497c5394a747d1fa4590362b9cf))

## [14.17.1](https://github.com/help-me-mom/ng-mocks/compare/v14.17.0...v14.17.1) (2026-08-12)


### Bug Fixes

* **core:** preserve Angular EffectScheduler [#14613](https://github.com/help-me-mom/ng-mocks/issues/14613) ([#14614](https://github.com/help-me-mom/ng-mocks/issues/14614)) ([2464f9c](https://github.com/help-me-mom/ng-mocks/commit/2464f9c4f291d64a48ced1829d0f828c6af0fbbd))
* **core:** preserve Angular runtime services ([9b8a5e1](https://github.com/help-me-mom/ng-mocks/commit/9b8a5e15ee433bc579264dfdb63fcc69cda3028b)), closes [#14613](https://github.com/help-me-mom/ng-mocks/issues/14613)
* **core:** preserve Angular runtime services ([#14619](https://github.com/help-me-mom/ng-mocks/issues/14619)) ([cec80f9](https://github.com/help-me-mom/ng-mocks/commit/cec80f9d7f50a810e3d2c2b8d7f8558ab3b76edb))

# [14.17.0](https://github.com/help-me-mom/ng-mocks/compare/v14.16.1...v14.17.0) (2026-08-10)


### Bug Fixes

* **MockBuilder:** mock inject dependencies in classic components [#14560](https://github.com/help-me-mom/ng-mocks/issues/14560) ([#14564](https://github.com/help-me-mom/ng-mocks/issues/14564)) ([e65fc36](https://github.com/help-me-mom/ng-mocks/commit/e65fc36c68e4686fb8c96feb431fabba5c4fe650))
* **MockRender:** schedule zoneless input updates [#12061](https://github.com/help-me-mom/ng-mocks/issues/12061) ([#14563](https://github.com/help-me-mom/ng-mocks/issues/14563)) ([4071490](https://github.com/help-me-mom/ng-mocks/commit/40714906cf07723f2de2e2a187d797b928be0e84))


### Features

* **MockRender:** support signal input initial values [#11101](https://github.com/help-me-mom/ng-mocks/issues/11101) ([#14559](https://github.com/help-me-mom/ng-mocks/issues/14559)) ([e4e5df6](https://github.com/help-me-mom/ng-mocks/commit/e4e5df6ef0ab7f3cfd97ee1b0ac6927923c758e2))
* **vitest:** support Angular's native Vitest runner [#7802](https://github.com/help-me-mom/ng-mocks/issues/7802) ([#14562](https://github.com/help-me-mom/ng-mocks/issues/14562)) ([ac71e8a](https://github.com/help-me-mom/ng-mocks/commit/ac71e8a6da7f8c0ddd4c8967a6caab416dbe7a08))

## [14.16.1](https://github.com/help-me-mom/ng-mocks/compare/v14.16.0...v14.16.1) (2026-08-06)


### Bug Fixes

* **build:** restore CommonJS Angular initialization order ([#14558](https://github.com/help-me-mom/ng-mocks/issues/14558)) ([555d940](https://github.com/help-me-mom/ng-mocks/commit/555d940575fadd84255c0fdf488ac54f0bf5e58e))
* **MockBuilder:** mock inject dependencies in kept services [#14544](https://github.com/help-me-mom/ng-mocks/issues/14544) ([#14557](https://github.com/help-me-mom/ng-mocks/issues/14557)) ([9e4a72e](https://github.com/help-me-mom/ng-mocks/commit/9e4a72ebe4d8d68690ca1d9fea41bf2f29e5fcb8))
* **MockService:** suppress class constructors [#14528](https://github.com/help-me-mom/ng-mocks/issues/14528) ([#14554](https://github.com/help-me-mom/ng-mocks/issues/14554)) ([e0f09b0](https://github.com/help-me-mom/ng-mocks/commit/e0f09b066c48dd00129e1d8de1c8c41c322cbd5b))

# [14.16.0](https://github.com/help-me-mom/ng-mocks/compare/v14.15.3...v14.16.0) (2026-08-03)


### Bug Fixes

* **TestBed:** allow TestBed.inject overrides for mocked declarations [#7937](https://github.com/help-me-mom/ng-mocks/issues/7937) [#13312](https://github.com/help-me-mom/ng-mocks/issues/13312) ([d0743f6](https://github.com/help-me-mom/ng-mocks/commit/d0743f6369d17f5c8c7255ee25a1880ad4bf9553))
* **ci:** use verified Codecov CLI ([4e2b495](https://github.com/help-me-mom/ng-mocks/commit/4e2b4955868299135898b7d6cd40367dec701006))
* **core:** preserve defer blocks with mocks [#7742](https://github.com/help-me-mom/ng-mocks/issues/7742) ([#14515](https://github.com/help-me-mom/ng-mocks/issues/14515)) ([9706b52](https://github.com/help-me-mom/ng-mocks/commit/9706b527430c6e9eb6fe0d609d2945150c353e81))
* **e2e/a17:** compile signal inputs [#7976](https://github.com/help-me-mom/ng-mocks/issues/7976) ([#14511](https://github.com/help-me-mom/ng-mocks/issues/14511)) ([1908a20](https://github.com/help-me-mom/ng-mocks/commit/1908a20b744db05172636eab7cd11cc78dedd20d))
* **e2e/jest:** align TypeScript 6 config ([91afc59](https://github.com/help-me-mom/ng-mocks/commit/91afc59dfddea36942b2ff70fbc634f68c0ef2b4))
* **MockBuilder:** mock global runtime tokens [#10760](https://github.com/help-me-mom/ng-mocks/issues/10760) ([#14512](https://github.com/help-me-mom/ng-mocks/issues/14512)) ([0f1718f](https://github.com/help-me-mom/ng-mocks/commit/0f1718fbdac809f9a9d2a1d137b4d675c1f7395f))
* **MockBuilder:** mock standalone inject services [#9397](https://github.com/help-me-mom/ng-mocks/issues/9397) ([#14508](https://github.com/help-me-mom/ng-mocks/issues/14508)) ([03d1223](https://github.com/help-me-mom/ng-mocks/commit/03d12234a867ad302d583a7fe80861231f4ea051))
* **MockBuilder:** support deep module re-exports [#7490](https://github.com/help-me-mom/ng-mocks/issues/7490) ([#14503](https://github.com/help-me-mom/ng-mocks/issues/14503)) ([54df8fb](https://github.com/help-me-mom/ng-mocks/commit/54df8fb84fc07a0ad3ab6e74f0ccd0f25fb4c61f))
* **MockBuilder:** support kept functional resolvers [#7495](https://github.com/help-me-mom/ng-mocks/issues/7495) ([#14504](https://github.com/help-me-mom/ng-mocks/issues/14504)) ([817ff27](https://github.com/help-me-mom/ng-mocks/commit/817ff2703834a21273c6c7127c1be59bad8d96d3))
* **MockComponent:** handle circular standalone imports [#8627](https://github.com/help-me-mom/ng-mocks/issues/8627) ([#14507](https://github.com/help-me-mom/ng-mocks/issues/14507)) ([851538a](https://github.com/help-me-mom/ng-mocks/commit/851538adf3e2f4f2d40693eed3ca78f0c04260dc))
* **MockComponent:** preserve signal input behavior [#13671](https://github.com/help-me-mom/ng-mocks/issues/13671) ([#14490](https://github.com/help-me-mom/ng-mocks/issues/14490)) ([b8f0b71](https://github.com/help-me-mom/ng-mocks/commit/b8f0b71ce0b427772c8d8f500a9342bf8fec8ae5))
* **MockRender:** preserve callable input values [#13089](https://github.com/help-me-mom/ng-mocks/issues/13089) ([#14491](https://github.com/help-me-mom/ng-mocks/issues/14491)) ([450873f](https://github.com/help-me-mom/ng-mocks/commit/450873f92c1b293ded6248786e9e9b77a86d17c6))
* **MockRender:** preserve TestBed module options [#11324](https://github.com/help-me-mom/ng-mocks/issues/11324) ([#14494](https://github.com/help-me-mom/ng-mocks/issues/14494)) ([158d872](https://github.com/help-me-mom/ng-mocks/commit/158d87206ce4712f4b26835a614e0015ba332ae1))
* **MockRender:** respect implicit OnPush strategy [#14157](https://github.com/help-me-mom/ng-mocks/issues/14157) ([#14489](https://github.com/help-me-mom/ng-mocks/issues/14489)) ([41e982c](https://github.com/help-me-mom/ng-mocks/commit/41e982c334a1425d06f6c9910facb98bfdec6dc5))
* **MockRender:** support setInput for signal inputs [#11001](https://github.com/help-me-mom/ng-mocks/issues/11001) ([#14496](https://github.com/help-me-mom/ng-mocks/issues/14496)) ([6d1a832](https://github.com/help-me-mom/ng-mocks/commit/6d1a83216a107e66fc5bd63211cc0b07cf24f8b4))
* **MockRender:** type signal input bindings [#14003](https://github.com/help-me-mom/ng-mocks/issues/14003) ([#14004](https://github.com/help-me-mom/ng-mocks/issues/14004)) ([bd3aa82](https://github.com/help-me-mom/ng-mocks/commit/bd3aa822f3cc1aef9888d86fe3007dc2bc3dab58))
* **MockService:** harden function detection ([#14514](https://github.com/help-me-mom/ng-mocks/issues/14514)) ([708451d](https://github.com/help-me-mom/ng-mocks/commit/708451d6388843e4619b18fbfe5d6d908f523778))
* **nx:** require discovered tests ([3f34dab](https://github.com/help-me-mom/ng-mocks/commit/3f34dab22f395750ef580a8240d15fbf5649045f))
* **TestBed:** preserve unmocked standalone imports [#8649](https://github.com/help-me-mom/ng-mocks/issues/8649) ([#14501](https://github.com/help-me-mom/ng-mocks/issues/14501)) ([8109ab0](https://github.com/help-me-mom/ng-mocks/commit/8109ab047aa9ca2407bea2579a9a28ada0532507))
* **TestBed:** support compiled platform modules [#12725](https://github.com/help-me-mom/ng-mocks/issues/12725) ([#14493](https://github.com/help-me-mom/ng-mocks/issues/14493)) ([ad72ab5](https://github.com/help-me-mom/ng-mocks/commit/ad72ab5bdf098d9f7d141844343d51ae4e0ba5c7))


### Features

* **MockService:** mock own object properties [#10919](https://github.com/help-me-mom/ng-mocks/issues/10919) ([220c71f](https://github.com/help-me-mom/ng-mocks/commit/220c71f20eba01e1017d4421a8cf8f6863de8a77))


## [14.15.3](https://github.com/help-me-mom/ng-mocks/compare/v14.15.2...v14.15.3) (2026-05-27)


### Bug Fixes

* **a22:** update angular monorepo ([#13921](https://github.com/help-me-mom/ng-mocks/issues/13921)) ([26ee2b0](https://github.com/help-me-mom/ng-mocks/commit/26ee2b073bc119b16fb12a3f16b932525753f637))
* **injector:** keep useFactory root providers for kept injectables ([#7938](https://github.com/help-me-mom/ng-mocks/issues/7938)) ([86cb0e9](https://github.com/help-me-mom/ng-mocks/commit/86cb0e962ee9dcd9e67633cc8c13f437de82997a))
* support signal model mock bindings [#10942](https://github.com/help-me-mom/ng-mocks/issues/10942) ([32e3418](https://github.com/help-me-mom/ng-mocks/commit/32e3418fbaba545c288028456968608dc6ccb13f))

## [14.15.2](https://github.com/help-me-mom/ng-mocks/compare/v14.15.1...v14.15.2) (2026-03-15)


### Bug Fixes

* **a20:** adding support of angular 20 ([#13127](https://github.com/help-me-mom/ng-mocks/issues/13127)) ([340585e](https://github.com/help-me-mom/ng-mocks/commit/340585eab40e7d76a3f942c8e91eb9ff2d5887f3))
* **a21:** official Angular 21 support ([#13295](https://github.com/help-me-mom/ng-mocks/issues/13295)) ([1885657](https://github.com/help-me-mom/ng-mocks/commit/1885657cf00fe0f476af2a4e37c09e7bebc7198d))
* **a22:** official Angular 22 support ([#13298](https://github.com/help-me-mom/ng-mocks/issues/13298)) ([1d0d039](https://github.com/help-me-mom/ng-mocks/commit/1d0d039b16c19c645161dd46650c53f737b38576))
* allow MockBuilder.replace on components with injectable bases [#8201](https://github.com/help-me-mom/ng-mocks/issues/8201) ([0c99c20](https://github.com/help-me-mom/ng-mocks/commit/0c99c206ec0b01bcfe668339e96074ad46acbd03))
* avoid MockInstance false no-deprecated warnings [#10217](https://github.com/help-me-mom/ng-mocks/issues/10217) ([#13306](https://github.com/help-me-mom/ng-mocks/issues/13306)) ([dd917e0](https://github.com/help-me-mom/ng-mocks/commit/dd917e0ee2124290b0cabb19506d9e31f6dcb14b))
* keep useExisting providers for kept standalone CVAs [#10960](https://github.com/help-me-mom/ng-mocks/issues/10960) ([#13305](https://github.com/help-me-mom/ng-mocks/issues/13305)) ([db1f4c8](https://github.com/help-me-mom/ng-mocks/commit/db1f4c8b3afddaec8d2dee0652fe77e340aa964c))

## [14.15.1](https://github.com/help-me-mom/ng-mocks/compare/v14.15.0...v14.15.1) (2026-02-04)


### Bug Fixes

* new `viewChild` Symbol(SIGNAL) [#8634](https://github.com/help-me-mom/ng-mocks/issues/8634) ([d47c0b6](https://github.com/help-me-mom/ng-mocks/commit/d47c0b67b6fecb3920a6fff3e6a84da5ef367af5))

# [14.15.0](https://github.com/help-me-mom/ng-mocks/compare/v14.14.0...v14.15.0) (2025-12-20)


### Features

* support signal input from angular ([5618d0a](https://github.com/help-me-mom/ng-mocks/commit/5618d0a0d4b5e3e4c298f14502d3e864d96543f2)), closes [#9698](https://github.com/help-me-mom/ng-mocks/issues/9698) [#8818](https://github.com/help-me-mom/ng-mocks/issues/8818)

# [14.14.0](https://github.com/help-me-mom/ng-mocks/compare/v14.13.5...v14.14.0) (2025-10-11)


### Features

* respect multiple args for creation of component [#12293](https://github.com/help-me-mom/ng-mocks/issues/12293) ([#12307](https://github.com/help-me-mom/ng-mocks/issues/12307)) ([c90738f](https://github.com/help-me-mom/ng-mocks/commit/c90738fdaa0de1563e8e8857425cb34cb54ac3a8))

## [14.13.5](https://github.com/help-me-mom/ng-mocks/compare/v14.13.4...v14.13.5) (2025-05-22)


### Bug Fixes

* **a20:** support of Angular 20 [#11187](https://github.com/help-me-mom/ng-mocks/issues/11187) ([1f30e86](https://github.com/help-me-mom/ng-mocks/commit/1f30e8687ad0d0e1bee809f35e79321b7e65c3ad))
* respect TestBed teardown [#11324](https://github.com/help-me-mom/ng-mocks/issues/11324) ([934edcc](https://github.com/help-me-mom/ng-mocks/commit/934edcc30ac931d82dbb91316be9a9010e10c6f5))

## [14.13.4](https://github.com/help-me-mom/ng-mocks/compare/v14.13.3...v14.13.4) (2025-03-11)


### Bug Fixes

* **core:** standalone optimization and ngx-translate e2e integration [#10752](https://github.com/help-me-mom/ng-mocks/issues/10752) ([eda80eb](https://github.com/help-me-mom/ng-mocks/commit/eda80ebbcc5d34ca0da4e65875e51ecbf3993156))
* **core:** standalone optimization and ngx-translate e2e integration [#10752](https://github.com/help-me-mom/ng-mocks/issues/10752) ([#11186](https://github.com/help-me-mom/ng-mocks/issues/11186)) ([b090d40](https://github.com/help-me-mom/ng-mocks/commit/b090d4054fe319e654409046b1dc32aaa79b1d8c))
* **ngMocks.findTemplateRef:** detects NgTemplates correctly [#11179](https://github.com/help-me-mom/ng-mocks/issues/11179) ([a88afb8](https://github.com/help-me-mom/ng-mocks/commit/a88afb8ffeec630ab545a7d1f4d0a09043876a53))
* **ngMocks.reveal:** detects nodes correctly [#11182](https://github.com/help-me-mom/ng-mocks/issues/11182) ([0b7af2d](https://github.com/help-me-mom/ng-mocks/commit/0b7af2d34a2456b0bd3339c9ac416aef20ba10dc))

## [14.13.3](https://github.com/help-me-mom/ng-mocks/compare/v14.13.2...v14.13.3) (2025-03-09)


### Bug Fixes

* 9666 Performance ([#10825](https://github.com/help-me-mom/ng-mocks/issues/10825)) ([bb695ec](https://github.com/help-me-mom/ng-mocks/commit/bb695ecd9f998803e5439cdf234d7d4993dcf68c))
* **core:** [#9666](https://github.com/help-me-mom/ng-mocks/issues/9666) Performance ([bf630d7](https://github.com/help-me-mom/ng-mocks/commit/bf630d7b64cb5d7be558b63e89b079ea49bed6df))
* improves error message [#10020](https://github.com/help-me-mom/ng-mocks/issues/10020) ([ef1cf9d](https://github.com/help-me-mom/ng-mocks/commit/ef1cf9dcd2837ef64e5f12bfaddfcde11c517b5b))
* respecting standalone flag of obsolete libraries [#10762](https://github.com/help-me-mom/ng-mocks/issues/10762) ([26f2bc3](https://github.com/help-me-mom/ng-mocks/commit/26f2bc3112f72b50314e521a5c0ed245d190de6c))

## [14.13.2](https://github.com/help-me-mom/ng-mocks/compare/v14.13.1...v14.13.2) (2025-01-12)


### Bug Fixes

* **a19:** correct detection of standalone flag [#10306](https://github.com/help-me-mom/ng-mocks/issues/10306) [#10583](https://github.com/help-me-mom/ng-mocks/issues/10583) ([8963df3](https://github.com/help-me-mom/ng-mocks/commit/8963df3668b9faf3c28277aa86597331d608217f))
* **a19:** correct detection of standalone flag [#10306](https://github.com/help-me-mom/ng-mocks/issues/10306) [#10583](https://github.com/help-me-mom/ng-mocks/issues/10583) ([#10751](https://github.com/help-me-mom/ng-mocks/issues/10751)) ([fec44bd](https://github.com/help-me-mom/ng-mocks/commit/fec44bd0e1db4a55e36f7ab9d61d9c6c0610640c))
* **a19:** respecting default standalone flag since angular 19 ([fac711a](https://github.com/help-me-mom/ng-mocks/commit/fac711a323702842cc9d80f078ff8f73baae34ee))
* **a19:** support of Angular 19 [#10503](https://github.com/help-me-mom/ng-mocks/issues/10503) [#10632](https://github.com/help-me-mom/ng-mocks/issues/10632) ([f9a73ab](https://github.com/help-me-mom/ng-mocks/commit/f9a73abd603d455d1101edfd0a435b739ed70f85))
* **a19:** support of Angular 19 [#10503](https://github.com/help-me-mom/ng-mocks/issues/10503) [#10632](https://github.com/help-me-mom/ng-mocks/issues/10632) ([#10754](https://github.com/help-me-mom/ng-mocks/issues/10754)) ([b6b24d5](https://github.com/help-me-mom/ng-mocks/commit/b6b24d5d9cd4dade11967d9c12c17bff31a9f2f7))

## [14.13.1](https://github.com/help-me-mom/ng-mocks/compare/v14.13.0...v14.13.1) (2024-08-25)


### Bug Fixes

* unable to bind ngIf in angular 17+ ([7c816e6](https://github.com/help-me-mom/ng-mocks/commit/7c816e67ced783e943653d10aef2cdc393ffe8e0)), closes [#8884](https://github.com/help-me-mom/ng-mocks/issues/8884)

# [14.13.0](https://github.com/help-me-mom/ng-mocks/compare/v14.12.2...v14.13.0) (2024-06-01)


### Features

* a18 support ([e2c1dff](https://github.com/help-me-mom/ng-mocks/commit/e2c1dffb189a451e933bb04aa052a55019ffb341))

## [14.12.2](https://github.com/help-me-mom/ng-mocks/compare/v14.12.1...v14.12.2) (2024-04-13)


### Bug Fixes

* unable to find instance in case of ng17 control flow ([f6418d7](https://github.com/help-me-mom/ng-mocks/commit/f6418d724a9f82830d90f64c2aced9c0ba00f451)), closes [#7216](https://github.com/help-me-mom/ng-mocks/issues/7216)

## [14.12.1](https://github.com/ike18t/ng-mocks/compare/v14.12.0...v14.12.1) (2023-11-19)


### Bug Fixes

* undefined issue with some modules ([8045447](https://github.com/ike18t/ng-mocks/commit/804544735dcfacd8081d0f1f73583d87f8813d6b))

# [14.12.0](https://github.com/ike18t/ng-mocks/compare/v14.11.0...v14.12.0) (2023-11-18)


### Bug Fixes

* **ci:** running npm after nvm [#6505](https://github.com/ike18t/ng-mocks/issues/6505) ([5a115a7](https://github.com/ike18t/ng-mocks/commit/5a115a70359d7cf69d663afddc05cb441624c0f8))
* **docs:** Fixed typo in MockBuilder docs ([3fa9b54](https://github.com/ike18t/ng-mocks/commit/3fa9b54d08bdd64ac0a9837c8181cacb6fc2827e))
* **MockBuilder:** detecting parent modules to build correct TestBed [#6928](https://github.com/ike18t/ng-mocks/issues/6928) ([2d0012c](https://github.com/ike18t/ng-mocks/commit/2d0012c79b0028bb82cfe5dc13cc91b7fa16967a))
* **MockBuilder:** respects global rules as they would be chain calls [#6402](https://github.com/ike18t/ng-mocks/issues/6402) ([23d9ba6](https://github.com/ike18t/ng-mocks/commit/23d9ba6876bf9984753e3d8bd80d6605c96cb6dc))
* **ng-mocks:** a17 support ([ea19983](https://github.com/ike18t/ng-mocks/commit/ea19983476267759c8b18b02bfc22cfc9ab2bd72))
* **ngMocks:** respects custom errors on lookups [#7041](https://github.com/ike18t/ng-mocks/issues/7041) ([6c78f54](https://github.com/ike18t/ng-mocks/commit/6c78f548a45fe761d9519cae189ffd70bdb629a8))


### Features

* **MockBuilder:** supports EnvironmentProviders [#7011](https://github.com/ike18t/ng-mocks/issues/7011) ([b3ca1d4](https://github.com/ike18t/ng-mocks/commit/b3ca1d49f7f282952ae4aad607a7609f165fa11b))

# [14.11.0](https://github.com/ike18t/ng-mocks/compare/v14.10.1...v14.11.0) (2023-06-11)


### Bug Fixes

* **MockService:** respects prototypes of customizations [#5989](https://github.com/ike18t/ng-mocks/issues/5989) ([e9945fe](https://github.com/ike18t/ng-mocks/commit/e9945fe21c3e243d6e5785a3f9e960e170970dbd))


### Features

* **MockBuilder:** can be extended with custom methods [#5417](https://github.com/ike18t/ng-mocks/issues/5417) ([8da8c9d](https://github.com/ike18t/ng-mocks/commit/8da8c9d11d507fd9c664ceb82d22436e0e054808))

## [14.10.1](https://github.com/ike18t/ng-mocks/compare/v14.10.0...v14.10.1) (2023-05-13)


### Bug Fixes

* **MockInstance:** multi-token and multi-service [#5585](https://github.com/ike18t/ng-mocks/issues/5585) ([9c85dea](https://github.com/ike18t/ng-mocks/commit/9c85dea23cec56e91e571526bac719c8591c7d1b))

# [14.10.0](https://github.com/ike18t/ng-mocks/compare/v14.9.0...v14.10.0) (2023-04-23)


### Bug Fixes

* **core:** better eval code to extend es6 classes [#5465](https://github.com/ike18t/ng-mocks/issues/5465) ([2dd66cd](https://github.com/ike18t/ng-mocks/commit/2dd66cd3b8d871e980629120ab974aacbe32ea1f))
* **MockBuilder:** touches kept modules in standalone components [#5520](https://github.com/ike18t/ng-mocks/issues/5520) ([1589172](https://github.com/ike18t/ng-mocks/commit/1589172358e9cb6beb3312c774f2423636766423))


### Features

* **core:** supporting functional guards and resolvers [#5455](https://github.com/ike18t/ng-mocks/issues/5455) ([d8a13c1](https://github.com/ike18t/ng-mocks/commit/d8a13c15adf4454074326af0acb8a1bc1ae93e94))

# [14.9.0](https://github.com/ike18t/ng-mocks/compare/v14.8.0...v14.9.0) (2023-04-15)


### Features

* **a16:** supporting required inputs [#5350](https://github.com/ike18t/ng-mocks/issues/5350) ([1303680](https://github.com/ike18t/ng-mocks/commit/1303680af24bedc503128b849e64d04b77cf9890))

# [14.8.0](https://github.com/ike18t/ng-mocks/compare/v14.7.3...v14.8.0) (2023-04-02)


### Features

* **core:** support of HostDirectives [#5117](https://github.com/ike18t/ng-mocks/issues/5117) ([b8414a4](https://github.com/ike18t/ng-mocks/commit/b8414a4515c8b7a9021c1a592ea30820818dbb2e))

## [14.7.3](https://github.com/ike18t/ng-mocks/compare/v14.7.2...v14.7.3) (2023-03-26)


### Bug Fixes

* **MockBuilder:** configuration first, process later [#5239](https://github.com/ike18t/ng-mocks/issues/5239) ([992ef6a](https://github.com/ike18t/ng-mocks/commit/992ef6a77b895918a3daeb031110deb19a3f90ea))
* **MockBuilder:** respects pipe-transform in early mocks [#5239](https://github.com/ike18t/ng-mocks/issues/5239) ([979d42b](https://github.com/ike18t/ng-mocks/commit/979d42bf668ee279a0f6dd9aed494095cc424573))

## [14.7.2](https://github.com/ike18t/ng-mocks/compare/v14.7.1...v14.7.2) (2023-03-25)


### Bug Fixes

* **core:** detecting self-references in mocks [#5262](https://github.com/ike18t/ng-mocks/issues/5262) ([c699d57](https://github.com/ike18t/ng-mocks/commit/c699d57fc77fc878986cddf33c18b4ac43539b3f))
* **core:** support of a16 [#5031](https://github.com/ike18t/ng-mocks/issues/5031) ([98bbc44](https://github.com/ike18t/ng-mocks/commit/98bbc441a3c1c8bb4dccd2348ac83e6468b75535))

## [14.7.1](https://github.com/ike18t/ng-mocks/compare/v14.7.0...v14.7.1) (2023-03-10)


### Bug Fixes

* **core:** removing dependency on ɵivyEnabled [#5118](https://github.com/ike18t/ng-mocks/issues/5118) ([ce2af65](https://github.com/ike18t/ng-mocks/commit/ce2af65f7dca853274434e5a06802e2aae53fb10))

# [14.7.0](https://github.com/ike18t/ng-mocks/compare/v14.6.0...v14.7.0) (2023-03-05)


### Bug Fixes

* **deps:** update nrwl monorepo to v15.8.5 ([f73f25a](https://github.com/ike18t/ng-mocks/commit/f73f25ac097e9892aec2c7c185f2677effc17df0))


### Features

* **ngMocks:** keep CommonModule [#5047](https://github.com/ike18t/ng-mocks/issues/5047) ([af1bd9e](https://github.com/ike18t/ng-mocks/commit/af1bd9e8808aa4e2520179a2a7a3abe3e2cd7bfc))

# [14.6.0](https://github.com/ike18t/ng-mocks/compare/v14.5.3...v14.6.0) (2023-01-21)


### Features

* **core:** ViewContainerRef.createComponent respects mocks [#4742](https://github.com/ike18t/ng-mocks/issues/4742) ([bd93b7b](https://github.com/ike18t/ng-mocks/commit/bd93b7b671306aa11e5732d0d72020e177330d52))

## [14.5.3](https://github.com/ike18t/ng-mocks/compare/v14.5.2...v14.5.3) (2023-01-15)


### Bug Fixes

* **MockBuilder:** precise exports via TestBed.configureTestingModule [#4641](https://github.com/ike18t/ng-mocks/issues/4641) ([66a8ecc](https://github.com/ike18t/ng-mocks/commit/66a8ecc403c1f1705e151eeb680b2b6552799e16))

## [14.5.2](https://github.com/ike18t/ng-mocks/compare/v14.5.1...v14.5.2) (2023-01-06)


### Bug Fixes

* **MockBuilder:** imports modules with providers on root level [#4613](https://github.com/ike18t/ng-mocks/issues/4613) ([3ed8ae4](https://github.com/ike18t/ng-mocks/commit/3ed8ae4d46bb5f56228175951331b2efb579a6cb))

## [14.5.1](https://github.com/ike18t/ng-mocks/compare/v14.5.0...v14.5.1) (2022-12-24)


### Bug Fixes

* **core:** correctly defines TestBed with multiple declarations with the same selector [#4564](https://github.com/ike18t/ng-mocks/issues/4564) ([1e01f82](https://github.com/ike18t/ng-mocks/commit/1e01f82714a6275b863f0f67046944d879250d16))
* **core:** respecting transform in mock pipes [#4564](https://github.com/ike18t/ng-mocks/issues/4564) ([df51240](https://github.com/ike18t/ng-mocks/commit/df51240f588eaed8bacae9d1863acc51bd439425))

# [14.5.0](https://github.com/ike18t/ng-mocks/compare/v14.4.0...v14.5.0) (2022-12-11)


### Features

* **core:** hidden usage of MockBuilder in TestBed if kept and mock modules are used together [#4344](https://github.com/ike18t/ng-mocks/issues/4344) ([d77b6f2](https://github.com/ike18t/ng-mocks/commit/d77b6f21abc8553540ae5087081669cb6d6b5890))
* **MockInstance:** ignores undefined properties [#4367](https://github.com/ike18t/ng-mocks/issues/4367) ([70d9781](https://github.com/ike18t/ng-mocks/commit/70d9781bf23843a8afa1fa507c8038520c527e50))

# [14.4.0](https://github.com/ike18t/ng-mocks/compare/v14.3.4...v14.4.0) (2022-11-27)


### Bug Fixes

* **a15:** adding NG_MOCKS_ROOT_PROVIDERS for RouteReuseStrategy ([737247d](https://github.com/ike18t/ng-mocks/commit/737247db1b1983d6319d7476ddcba5a5989683b7))
* **core:** correct caching of touched declarations [#4344](https://github.com/ike18t/ng-mocks/issues/4344) ([233f014](https://github.com/ike18t/ng-mocks/commit/233f014387993ad24c599cb433cf7dcaba01d75b))


### Features

* **MockBuilder:** mocks root providers via inject function [#4282](https://github.com/ike18t/ng-mocks/issues/4282) ([dc7026e](https://github.com/ike18t/ng-mocks/commit/dc7026e1431eabea1bcf2b27e511e99e51a5995c))

## [14.3.4](https://github.com/ike18t/ng-mocks/compare/v14.3.3...v14.3.4) (2022-11-22)


### Bug Fixes

* **core:** respecting schemas in mock modules [#4228](https://github.com/ike18t/ng-mocks/issues/4228) ([b13bf34](https://github.com/ike18t/ng-mocks/commit/b13bf340e93ac4aa64ba50cae380fa1f8be61595))
* **core:** support for EnvironmentProviders ([bcb8112](https://github.com/ike18t/ng-mocks/commit/bcb81123abcac3cf9f237c77d9a097084e46c8ca))

## [14.3.3](https://github.com/ike18t/ng-mocks/compare/v14.3.2...v14.3.3) (2022-11-12)

## [14.3.2](https://github.com/ike18t/ng-mocks/compare/v14.3.1...v14.3.2) (2022-10-30)


### Bug Fixes

* **MockRender:** respecting customizations for declarations without selectors [#4032](https://github.com/ike18t/ng-mocks/issues/4032) ([880f5dd](https://github.com/ike18t/ng-mocks/commit/880f5dd63a2468c148185bcd398c6ea231024ed0))

## [14.3.1](https://github.com/ike18t/ng-mocks/compare/v14.3.0...v14.3.1) (2022-10-23)


### Bug Fixes

* **a15:** supporting env provides [#3887](https://github.com/ike18t/ng-mocks/issues/3887) ([2769644](https://github.com/ike18t/ng-mocks/commit/2769644a545147ea57398c20ca1074a807ced5e4))

# [14.3.0](https://github.com/ike18t/ng-mocks/compare/v14.2.4...v14.3.0) (2022-10-13)


### Features

* **MockRender:** the host element doesn't have __ngContext__ attribute anymore [#3811](https://github.com/ike18t/ng-mocks/issues/3811) ([0138df7](https://github.com/ike18t/ng-mocks/commit/0138df747fc73608519a88d8ac6066a7d25fb69c))

## [14.2.4](https://github.com/ike18t/ng-mocks/compare/v14.2.3...v14.2.4) (2022-10-09)


### Bug Fixes

* **core:** exporting internal types [#3709](https://github.com/ike18t/ng-mocks/issues/3709) ([8b9cb23](https://github.com/ike18t/ng-mocks/commit/8b9cb2336ed21ae491a0ccd6e73486a7164df38c))
* **core:** providers with useExisting will be kept if their value is a kept declaration [#3778](https://github.com/ike18t/ng-mocks/issues/3778) ([4ef2885](https://github.com/ike18t/ng-mocks/commit/4ef2885ce873c3432dcc38e2a148969b60ffa430))

## [14.2.3](https://github.com/ike18t/ng-mocks/compare/v14.2.2...v14.2.3) (2022-09-24)


### Bug Fixes

* **MockBuilder:** better detection of provided dependencies [#3635](https://github.com/ike18t/ng-mocks/issues/3635) ([4e9aeab](https://github.com/ike18t/ng-mocks/commit/4e9aeab8fb553dd836675956f55479b722bdec30))
* **MockRender:** does not throw on standalone declarations [#3636](https://github.com/ike18t/ng-mocks/issues/3636) ([b2de841](https://github.com/ike18t/ng-mocks/commit/b2de841fe74685b93ad27511f35c7e4f778defbf))

## [14.2.2](https://github.com/ike18t/ng-mocks/compare/v14.2.1...v14.2.2) (2022-09-18)


### Bug Fixes

* **a15:** adding A15 support [#3495](https://github.com/ike18t/ng-mocks/issues/3495) ([f1125a7](https://github.com/ike18t/ng-mocks/commit/f1125a71cbe2bf18f3a7c16acf90ab3933fd9a67))

## [14.2.1](https://github.com/ike18t/ng-mocks/compare/v14.2.0...v14.2.1) (2022-09-09)


### Bug Fixes

* **core:** supports TS 4.8.3 [#3514](https://github.com/ike18t/ng-mocks/issues/3514) ([5b49b92](https://github.com/ike18t/ng-mocks/commit/5b49b92249a28c71038b3540f92197c3d3be88fc))
* **MockBuilder:** type of TestBed [#3466](https://github.com/ike18t/ng-mocks/issues/3466) ([6d8cef7](https://github.com/ike18t/ng-mocks/commit/6d8cef79cdfef529478893053592218999744a96))
* **ngMocks.faster:** support of angular 14.2.0 [#3466](https://github.com/ike18t/ng-mocks/issues/3466) ([5f893bb](https://github.com/ike18t/ng-mocks/commit/5f893bb98172eef78fab3aecb025159f1860cbfc))

# [14.2.0](https://github.com/ike18t/ng-mocks/compare/v14.1.3...v14.2.0) (2022-08-21)


### Features

* **ngMocks:** supports custom method names for change and touch [#3341](https://github.com/ike18t/ng-mocks/issues/3341) ([5068407](https://github.com/ike18t/ng-mocks/commit/5068407265531af88ad3d7679c7ef028965b1763))

## [14.1.3](https://github.com/ike18t/ng-mocks/compare/v14.1.2...v14.1.3) (2022-08-09)


### Bug Fixes

* **core:** generates compatible function names [#3274](https://github.com/ike18t/ng-mocks/issues/3274) ([3a1dfab](https://github.com/ike18t/ng-mocks/commit/3a1dfab358f581f121b78d1bd2f52b5b1ec0e5bd))

## [14.1.2](https://github.com/ike18t/ng-mocks/compare/v14.1.1...v14.1.2) (2022-08-07)


### Bug Fixes

* **MockBuilder:** respects initial config of declarations [#3265](https://github.com/ike18t/ng-mocks/issues/3265) ([1bea651](https://github.com/ike18t/ng-mocks/commit/1bea651e0f6d6199306d76bf76d7a8559ec9361d))

## [14.1.1](https://github.com/ike18t/ng-mocks/compare/v14.1.0...v14.1.1) (2022-07-31)


### Bug Fixes

* **MockBuilder:** respects global configuration for standalone dependencies [#3161](https://github.com/ike18t/ng-mocks/issues/3161) ([577e1d4](https://github.com/ike18t/ng-mocks/commit/577e1d4541a2fb928414ff3bb49fa9310790e773))

# [14.1.0](https://github.com/ike18t/ng-mocks/compare/v14.0.2...v14.1.0) (2022-07-15)


### Bug Fixes

* **core:** detecting and mocking standalone directives correctly [#3100](https://github.com/ike18t/ng-mocks/issues/3100) ([560b334](https://github.com/ike18t/ng-mocks/commit/560b33435279b0694ea6a941ca45ffb7af24a404))
* **core:** preventing recursion of self pointers [#3095](https://github.com/ike18t/ng-mocks/issues/3095) ([793a3c5](https://github.com/ike18t/ng-mocks/commit/793a3c53700f21f31bccca7d3df3c56f0cfbd6be))


### Features

* **MockRender:** supports Self providers [#3053](https://github.com/ike18t/ng-mocks/issues/3053) ([c455e25](https://github.com/ike18t/ng-mocks/commit/c455e25ee6000c8f786667e4a763bdfc1e7f6990))

## [14.0.2](https://github.com/ike18t/ng-mocks/compare/v14.0.1...v14.0.2) (2022-07-11)

* Moved to [help-me-mom](https://github.com/help-me-mom) organization on GitHub

## [14.0.1](https://github.com/help-me-mom/ng-mocks/compare/v14.0.0...v14.0.1) (2022-06-19)


### Bug Fixes

* **core:** provide mjs in package.json [#2846](https://github.com/help-me-mom/ng-mocks/issues/2846) ([1d007dd](https://github.com/help-me-mom/ng-mocks/commit/1d007dd282db7cd35e7c12548ca5f5f0e7d77fb9))
* **MockBuilder:** add undecorated classes to providers [#2845](https://github.com/help-me-mom/ng-mocks/issues/2845) ([29b6591](https://github.com/help-me-mom/ng-mocks/commit/29b6591e93512bcf109151925f92615968e4f9b4))

# [14.0.0](https://github.com/help-me-mom/ng-mocks/compare/v13.5.2...v14.0.0) (2022-06-18)


### Bug Fixes

* **MockBuilder:** respect extension of classes with different decorators [#2646](https://github.com/help-me-mom/ng-mocks/issues/2646) ([d069a90](https://github.com/help-me-mom/ng-mocks/commit/d069a9047cc3188bea384632ffa1d3a0a62a09da))


### Features

* **core:** Support of standalone declarations [#2687](https://github.com/help-me-mom/ng-mocks/issues/2687) ([797cec3](https://github.com/help-me-mom/ng-mocks/commit/797cec34c9afa94298fdfa3a971d92d54439969b))
* **MockBuilder:** default flags as dependency or export [#2647](https://github.com/help-me-mom/ng-mocks/issues/2647) ([f37a663](https://github.com/help-me-mom/ng-mocks/commit/f37a663761ec7a5cc122661cb91b6b82f99b5ed4))


### BREAKING CHANGES

* **MockBuilder:** MockBuilder with 2 params marks all chain calls as dependency
* **MockBuilder:** MockBuilder with 0-1 params marks all chain calls as export

## [13.5.2](https://github.com/help-me-mom/ng-mocks/compare/v13.5.1...v13.5.2) (2022-05-14)


### Bug Fixes

* **core:** correct type for AbstractType ([6fbf18d](https://github.com/help-me-mom/ng-mocks/commit/6fbf18d746c8cea5d284dfd9abbf5fbb51ac17eb))
* **core:** using this as global object ([5d21523](https://github.com/help-me-mom/ng-mocks/commit/5d21523ce03aa6c0a10cf69b564d3c030964d1ae))

## [13.5.1](https://github.com/help-me-mom/ng-mocks/compare/v13.5.0...v13.5.1) (2022-05-07)


### Bug Fixes

* **MockRender:** renders pipes with $implicit param [#2398](https://github.com/help-me-mom/ng-mocks/issues/2398) ([03f5f5e](https://github.com/help-me-mom/ng-mocks/commit/03f5f5e944cb7b4dedbdd8bf0e5e380bfbfc1257))

# [13.5.0](https://github.com/help-me-mom/ng-mocks/compare/v13.4.2...v13.5.0) (2022-05-01)


### Bug Fixes

* **ngMocks.findInstance:** finds pipes in attributes [#2314](https://github.com/help-me-mom/ng-mocks/issues/2314) ([1b8868f](https://github.com/help-me-mom/ng-mocks/commit/1b8868f21cd01f9aaa65ed0a5273e6f5a62c2228))
* **ngMocks.findInstance:** works without fixture [#2311](https://github.com/help-me-mom/ng-mocks/issues/2311) ([7752914](https://github.com/help-me-mom/ng-mocks/commit/7752914d9574cce447559c7196764ab484769fa1))


### Features

* **MockProvider:** simple generators for different types [#599](https://github.com/help-me-mom/ng-mocks/issues/599) ([9d90121](https://github.com/help-me-mom/ng-mocks/commit/9d90121faea5e70d679d5fb9b2c1e4a4a7345232))

## [13.4.2](https://github.com/help-me-mom/ng-mocks/compare/v13.4.1...v13.4.2) (2022-04-11)


### Bug Fixes

* exporting package.json ([4441f59](https://github.com/help-me-mom/ng-mocks/commit/4441f595cc407052f5b843fbb1127f43c122550f))

## [13.4.2-alpha.1](https://github.com/help-me-mom/ng-mocks/compare/v13.4.1...v13.4.2-alpha.1) (2022-04-11)


### Bug Fixes

* exporting package.json ([4441f59](https://github.com/help-me-mom/ng-mocks/commit/4441f595cc407052f5b843fbb1127f43c122550f))

## [13.4.1](https://github.com/help-me-mom/ng-mocks/compare/v13.4.0...v13.4.1) (2022-04-10)


### Bug Fixes

* **core:** exporting types in package.json [#2198](https://github.com/help-me-mom/ng-mocks/issues/2198) ([63d0516](https://github.com/help-me-mom/ng-mocks/commit/63d05164a817b497fc00e000b8ac80924f3c8d61))

# [13.4.0](https://github.com/help-me-mom/ng-mocks/compare/v13.3.0...v13.4.0) (2022-04-03)


### Bug Fixes

* **a14:** injecting mock components in vcr.createComponent [#333](https://github.com/help-me-mom/ng-mocks/issues/333) ([f3e5fd9](https://github.com/help-me-mom/ng-mocks/commit/f3e5fd97faa51fbcea070717085eb7ed8ae3abd0))
* **core:** BrowserAnimationsModule is optional dependency now [#1377](https://github.com/help-me-mom/ng-mocks/issues/1377) ([6f4e8da](https://github.com/help-me-mom/ng-mocks/commit/6f4e8da2b526d1095307ac84200143a9df379cce))
* **core:** removing isNgModuleDefWithProviders from exports [#2173](https://github.com/help-me-mom/ng-mocks/issues/2173) ([7501dc9](https://github.com/help-me-mom/ng-mocks/commit/7501dc9912bc88c89688ab48ff4c0987b26172a6))


### Features

* **core:** BrowserAnimationsModule better coverage [#1377](https://github.com/help-me-mom/ng-mocks/issues/1377) ([a2eaf88](https://github.com/help-me-mom/ng-mocks/commit/a2eaf8897b9dc6ad0a4108c24dd995f589d5fd63))

# [13.3.0](https://github.com/help-me-mom/ng-mocks/compare/v13.2.0...v13.3.0) (2022-03-27)


### Bug Fixes

* **core:** better error messages [#1168](https://github.com/help-me-mom/ng-mocks/issues/1168) ([cad1efb](https://github.com/help-me-mom/ng-mocks/commit/cad1efb215c888b6e639181bd67c0a8dcf495381))
* **ngMocks.stubMember:** forwarding stub values to point.componentInstance [#1165](https://github.com/help-me-mom/ng-mocks/issues/1165) ([3450e1d](https://github.com/help-me-mom/ng-mocks/commit/3450e1d8607f5233e51f99c471de8daaca86a6f3))


### Features

* **ngMocks.findInstance:** looks for instances in all matched DebugElements [#2105](https://github.com/help-me-mom/ng-mocks/issues/2105) ([bb39517](https://github.com/help-me-mom/ng-mocks/commit/bb39517dc7a69b709e3933e56c4b89aa6da26524))
* **ngMocks.findInstance:** supports tokens [#2097](https://github.com/help-me-mom/ng-mocks/issues/2097) ([9387209](https://github.com/help-me-mom/ng-mocks/commit/9387209d3f86ec474c449138a98d143a2b637482))


### Performance Improvements

* optimizing detection of global overrides [#1452](https://github.com/help-me-mom/ng-mocks/issues/1452) ([691a5c0](https://github.com/help-me-mom/ng-mocks/commit/691a5c0a297d058b6f660df31e76ab9c83038e5b))

# [13.2.0](https://github.com/help-me-mom/ng-mocks/compare/v13.1.1...v13.2.0) (2022-03-20)


### Bug Fixes

* **MockInstance:** correctly accepts falsy values [#2087](https://github.com/help-me-mom/ng-mocks/issues/2087) ([8900fc3](https://github.com/help-me-mom/ng-mocks/commit/8900fc37c6e6898a12908a8b00d73e01678f77fd))


### Features

* **ngMocks.defaultConfig:** config for MockBuilder [#971](https://github.com/help-me-mom/ng-mocks/issues/971) ([9415f57](https://github.com/help-me-mom/ng-mocks/commit/9415f571e0afd400495b9a6cb2f23c0c6ba281ce))

## [13.1.1](https://github.com/help-me-mom/ng-mocks/compare/v13.1.0...v13.1.1) (2022-03-12)


### Bug Fixes

* **a14:** adding a14 to peerDependencies ([e76b644](https://github.com/help-me-mom/ng-mocks/commit/e76b64413be8a58992ec546495a6f7c96ae26b18))
* **core:** generic in getMockedNgDefOf [#985](https://github.com/help-me-mom/ng-mocks/issues/985) ([567908d](https://github.com/help-me-mom/ng-mocks/commit/567908df9611781e6a7adfa3dfb84ed9f7e9e996))

# [13.1.0](https://github.com/help-me-mom/ng-mocks/compare/v13.0.4...v13.1.0) (2022-03-06)


### Bug Fixes

* **core:** mocking viewProviders [#1507](https://github.com/help-me-mom/ng-mocks/issues/1507) ([421c473](https://github.com/help-me-mom/ng-mocks/commit/421c473c3206ff8c01c4ea59ed3f5720d0826f18))


### Features

* **MockInstance:** resets root overrides likewise properties [#1256](https://github.com/help-me-mom/ng-mocks/issues/1256) ([a903556](https://github.com/help-me-mom/ng-mocks/commit/a903556c7aa5c101cf44a3c1f6d20a92e5c74698))

## [13.0.4](https://github.com/help-me-mom/ng-mocks/compare/v13.0.3...v13.0.4) (2022-02-27)


### Bug Fixes

* **a14:** root providers for ApplicationModule [#1932](https://github.com/help-me-mom/ng-mocks/issues/1932) ([fef7692](https://github.com/help-me-mom/ng-mocks/commit/fef769201b37b260c4a4029cba85c8efb079b90e))

## [13.0.3](https://github.com/help-me-mom/ng-mocks/compare/v13.0.2...v13.0.3) (2022-02-20)


### Bug Fixes

* **mock-render:** apply overrides to components with no selectors [#1876](https://github.com/help-me-mom/ng-mocks/issues/1876) ([b032746](https://github.com/help-me-mom/ng-mocks/commit/b032746161e307000afb8bafc368ae0d655c9c81))

## [13.0.2](https://github.com/help-me-mom/ng-mocks/compare/v13.0.1...v13.0.2) (2022-02-06)


### Bug Fixes

* **ie:** running IE on A5 and old nodejs ([087d58d](https://github.com/help-me-mom/ng-mocks/commit/087d58d873536921bc3b1745e38ac5213457eef3))

## [13.0.1](https://github.com/help-me-mom/ng-mocks/compare/v13.0.0...v13.0.1) (2022-02-06)


### Bug Fixes

* **e2e:** support for A14 ([c0bdcbf](https://github.com/help-me-mom/ng-mocks/commit/c0bdcbfe1416ed18be46b2c2cd1feec274bfa0c5))
* looking in vcr.createComponent on root node [#1596](https://github.com/help-me-mom/ng-mocks/issues/1596) ([5aa0d9a](https://github.com/help-me-mom/ng-mocks/commit/5aa0d9abf76bca49b45c3cd57db49964b5c532a4))

# [13.0.0](https://github.com/help-me-mom/ng-mocks/compare/v12.5.1...v13.0.0) (2022-01-23)


### Bug Fixes

* **a13:** creating known props and methods ([5386f77](https://github.com/help-me-mom/ng-mocks/commit/5386f77c51905d12868f55a873fb03ee80fa6d47))
* **a13:** parsing a9 declarations ([b12e00a](https://github.com/help-me-mom/ng-mocks/commit/b12e00af1b4b39bd74e6d8458909f6d4290b8e6f))
* **core:** correct resets on errors ([e3b1809](https://github.com/help-me-mom/ng-mocks/commit/e3b18090c543c397cb95d99db4e553fabacb12f7))
* **core:** ignoring host bindings in mocks [#1427](https://github.com/help-me-mom/ng-mocks/issues/1427) ([411842c](https://github.com/help-me-mom/ng-mocks/commit/411842c6350dfec6df5e25debca2ac36a0ed1d56))
* **core:** parsing only own declarations [#1587](https://github.com/help-me-mom/ng-mocks/issues/1587) ([978bdbc](https://github.com/help-me-mom/ng-mocks/commit/978bdbcb064c767acd6710099349f05ed09207a9))


### Features

* **a13:** recursive declarations ([396573f](https://github.com/help-me-mom/ng-mocks/commit/396573fa7c46d005959994457398bf7490c320af))
* **a13:** support ([88c9752](https://github.com/help-me-mom/ng-mocks/commit/88c9752a6c2ef23264910794eaebb3a5408f8e65))


### BREAKING CHANGES

* **a13:** Angular 13 only support

# [13.0.0-alpha.6](https://github.com/help-me-mom/ng-mocks/compare/v13.0.0-alpha.5...v13.0.0-alpha.6) (2022-01-18)


### Bug Fixes

* **core:** ignoring host bindings in mocks [#1427](https://github.com/help-me-mom/ng-mocks/issues/1427) ([411842c](https://github.com/help-me-mom/ng-mocks/commit/411842c6350dfec6df5e25debca2ac36a0ed1d56))

# [13.0.0-alpha.5](https://github.com/help-me-mom/ng-mocks/compare/v13.0.0-alpha.4...v13.0.0-alpha.5) (2022-01-17)


### Bug Fixes

* **core:** parsing only own declarations [#1587](https://github.com/help-me-mom/ng-mocks/issues/1587) ([978bdbc](https://github.com/help-me-mom/ng-mocks/commit/978bdbcb064c767acd6710099349f05ed09207a9))

# [13.0.0-alpha.4](https://github.com/help-me-mom/ng-mocks/compare/v13.0.0-alpha.3...v13.0.0-alpha.4) (2022-01-16)


### Bug Fixes

* **core:** correct resets on errors ([e3b1809](https://github.com/help-me-mom/ng-mocks/commit/e3b18090c543c397cb95d99db4e553fabacb12f7))

# [13.0.0-alpha.3](https://github.com/help-me-mom/ng-mocks/compare/v13.0.0-alpha.2...v13.0.0-alpha.3) (2022-01-15)


### Bug Fixes

* **a13:** creating known props and methods ([5386f77](https://github.com/help-me-mom/ng-mocks/commit/5386f77c51905d12868f55a873fb03ee80fa6d47))
* **a13:** parsing a9 declarations ([b12e00a](https://github.com/help-me-mom/ng-mocks/commit/b12e00af1b4b39bd74e6d8458909f6d4290b8e6f))

# [13.0.0-alpha.2](https://github.com/help-me-mom/ng-mocks/compare/v13.0.0-alpha.1...v13.0.0-alpha.2) (2022-01-09)


### Features

* **a13:** recursive declarations ([396573f](https://github.com/help-me-mom/ng-mocks/commit/396573fa7c46d005959994457398bf7490c320af))

# [13.0.0-alpha.1](https://github.com/help-me-mom/ng-mocks/compare/v12.5.1...v13.0.0-alpha.1) (2022-01-08)


### Features

* **a13:** support ([88c9752](https://github.com/help-me-mom/ng-mocks/commit/88c9752a6c2ef23264910794eaebb3a5408f8e65))


### BREAKING CHANGES

* **a13:** Angular 13 only support

## [12.5.1](https://github.com/help-me-mom/ng-mocks/compare/v12.5.0...v12.5.1) (2021-12-20)

# [12.5.0](https://github.com/help-me-mom/ng-mocks/compare/v12.4.0...v12.5.0) (2021-09-13)


### Bug Fixes

* **MockInstance:** proper reset on empty config [#1046](https://github.com/help-me-mom/ng-mocks/issues/1046) ([7d1642d](https://github.com/help-me-mom/ng-mocks/commit/7d1642d37628f4624d0090158c6c0bf0b4c6ed06))


### Features

* **core:** Angular 13 support [#918](https://github.com/help-me-mom/ng-mocks/issues/918) ([3452363](https://github.com/help-me-mom/ng-mocks/commit/3452363b66c1068dfe50a2255d42d812167f0da7))

# [12.4.0](https://github.com/help-me-mom/ng-mocks/compare/v12.3.1...v12.4.0) (2021-07-25)


### Features

* **core:** internal stack integration with mocha runner [#838](https://github.com/help-me-mom/ng-mocks/issues/838) ([14a97d0](https://github.com/help-me-mom/ng-mocks/commit/14a97d07022d3766f4e8648130b3f6aefdc017eb))
* **MockInstance:** console.warn on forgotten resets [#857](https://github.com/help-me-mom/ng-mocks/issues/857) ([3e35252](https://github.com/help-me-mom/ng-mocks/commit/3e352520fce57b1ee11a45d87d5c79614a8e9929))
* **MockInstance:** manual control of mock scopes [#857](https://github.com/help-me-mom/ng-mocks/issues/857) ([fc8a2ed](https://github.com/help-me-mom/ng-mocks/commit/fc8a2eda8f03126e2651e1a31425fb47860b821d))

## [12.3.1](https://github.com/help-me-mom/ng-mocks/compare/v12.3.0...v12.3.1) (2021-07-04)


### Bug Fixes

* **core:** right storage of internal stacks ([ba0b64b](https://github.com/help-me-mom/ng-mocks/commit/ba0b64b04f7d0c742209c4298dd6ab60517a43ef))

# [12.3.0](https://github.com/help-me-mom/ng-mocks/compare/v12.2.0...v12.3.0) (2021-07-03)


### Bug Fixes

* **core:** using commonjs only because of optional packages [#761](https://github.com/help-me-mom/ng-mocks/issues/761) ([adbad49](https://github.com/help-me-mom/ng-mocks/commit/adbad49de90cecda9133a6cdf33a4bc75446f956))
* **jest:** better detection and error reporting of jest.mock [#760](https://github.com/help-me-mom/ng-mocks/issues/760) ([0903a12](https://github.com/help-me-mom/ng-mocks/commit/0903a12eef11a302756c936ed606ee830331e419))
* **MockBuilder:** params support tokens and modules with providers [#762](https://github.com/help-me-mom/ng-mocks/issues/762) ([d58693e](https://github.com/help-me-mom/ng-mocks/commit/d58693eb679698fddb659af84d42aa1066683ad9))


### Features

* **ngMocks:** allows to suppress console logs [#578](https://github.com/help-me-mom/ng-mocks/issues/578) ([ee1c6bb](https://github.com/help-me-mom/ng-mocks/commit/ee1c6bbf9eaff52f80d378260c529d3374a5ee59))

# [12.2.0](https://github.com/help-me-mom/ng-mocks/compare/v12.1.2...v12.2.0) (2021-06-30)


### Bug Fixes

* **core:** allowing spies on ComponentFactoryResolver.resolveComponentFactory [#736](https://github.com/help-me-mom/ng-mocks/issues/736) ([fda714e](https://github.com/help-me-mom/ng-mocks/commit/fda714edf85db1c0378dc9ec8136524f798add3c))
* **core:** mock of mock will return itself ([4358b99](https://github.com/help-me-mom/ng-mocks/commit/4358b99340c83b9c22f80ce19d86b35ff444e69a))


### Features

* **core:** mock for root and platform definitions [#735](https://github.com/help-me-mom/ng-mocks/issues/735) ([04128b6](https://github.com/help-me-mom/ng-mocks/commit/04128b686fdb160c01634bd3284a8d17534ab50e))
* **core:** throw on console can accept custom method names ([fecc878](https://github.com/help-me-mom/ng-mocks/commit/fecc878813ffa31ccf1c465b45e9c0d68298ff8c))

## [12.1.2](https://github.com/help-me-mom/ng-mocks/compare/v12.1.1...v12.1.2) (2021-06-20)


### Performance Improvements

* **mock-render:** caching generated component [#731](https://github.com/help-me-mom/ng-mocks/issues/731) ([66e23c5](https://github.com/help-me-mom/ng-mocks/commit/66e23c50930028f6b204e87fc58905d861bbb0d5))

## [12.1.1](https://github.com/help-me-mom/ng-mocks/compare/v12.1.0...v12.1.1) (2021-06-19)


### Bug Fixes

* **core:** building cjs and mjs [#702](https://github.com/help-me-mom/ng-mocks/issues/702) ([f11c086](https://github.com/help-me-mom/ng-mocks/commit/f11c0861b80fec66ad6462c3bbb62a24105854f6))
* **core:** supports mocks for viewProviders [#726](https://github.com/help-me-mom/ng-mocks/issues/726) ([68f9946](https://github.com/help-me-mom/ng-mocks/commit/68f9946c0cd50745407b5eb79db539fe71337727))
* **faster:** support for pure TestBed [#721](https://github.com/help-me-mom/ng-mocks/issues/721) ([d4e0c8a](https://github.com/help-me-mom/ng-mocks/commit/d4e0c8ae39fc165795a8e4ff058cd26fe5c38f2d))
* **mock-builder:** provides globally exported providers from directives and components [#623](https://github.com/help-me-mom/ng-mocks/issues/623) ([58ee0d8](https://github.com/help-me-mom/ng-mocks/commit/58ee0d84304ec9a63eefe598c3cf7429a4f86107))

# [12.1.0](https://github.com/help-me-mom/ng-mocks/compare/v12.0.2...v12.1.0) (2021-06-05)


### Bug Fixes

* **core:** excluding StoreDevtoolsModule by default [#589](https://github.com/help-me-mom/ng-mocks/issues/589) ([c376e93](https://github.com/help-me-mom/ng-mocks/commit/c376e9343b52cef740700a7c1d4383d03e0b24c1))
* **core:** supporting jest-circus as a test runner [#610](https://github.com/help-me-mom/ng-mocks/issues/610) ([aaa0380](https://github.com/help-me-mom/ng-mocks/commit/aaa0380df91e985fe2b28b8eeac29c11f9833ba7))
* **jest:** a fix in advance to listen to jest hooks [#610](https://github.com/help-me-mom/ng-mocks/issues/610) ([1290c8a](https://github.com/help-me-mom/ng-mocks/commit/1290c8a48087e6aa9c9df1280616a6f3ede03c1b))
* **mock-builder:** keeps and mocks modules with providers properly [#625](https://github.com/help-me-mom/ng-mocks/issues/625) ([4d4ff49](https://github.com/help-me-mom/ng-mocks/commit/4d4ff49f6e2b412ad324735ca7952082849f4da2))
* **mock-render:** factory can be used in describes [#629](https://github.com/help-me-mom/ng-mocks/issues/629) ([f440760](https://github.com/help-me-mom/ng-mocks/commit/f4407609ccd68ee46153bf3461c21a7fd50e264e))
* **mock-render:** skipping proxy for bindings from factory [#621](https://github.com/help-me-mom/ng-mocks/issues/621) ([f4dae60](https://github.com/help-me-mom/ng-mocks/commit/f4dae609c625eda02c35056882995cff539f1e19))


### Features

* **core:** replacing animations with noop by default [#641](https://github.com/help-me-mom/ng-mocks/issues/641) ([ca65de3](https://github.com/help-me-mom/ng-mocks/commit/ca65de3a2747fd1ac69c2dcef47a4896c7aa13a2))


### Reverts

* Revert "chore(deps): update dependency jest to v27" ([1f4bd9a](https://github.com/help-me-mom/ng-mocks/commit/1f4bd9ab53441c0057653d99c4e679a2c77382c5))

## [12.0.2](https://github.com/help-me-mom/ng-mocks/compare/v12.0.1...v12.0.2) (2021-05-25)


### Bug Fixes

* **mock-render:** default to onTestBedFlushNeed = warn [#593](https://github.com/help-me-mom/ng-mocks/issues/593) ([a9e535c](https://github.com/help-me-mom/ng-mocks/commit/a9e535c75a8abd1ed8f6826f7581e03b9a84d759))
* **mock-render:** dynamic params and cdr for factory [#586](https://github.com/help-me-mom/ng-mocks/issues/586) ([73f54c5](https://github.com/help-me-mom/ng-mocks/commit/73f54c52731b60c988a28fa6f7fa6e951388fd9e))

## [12.0.1](https://github.com/help-me-mom/ng-mocks/compare/v12.0.0...v12.0.1) (2021-05-21)


### Bug Fixes

* **core:** a config parameter to suppress MockRender errors [#572](https://github.com/help-me-mom/ng-mocks/issues/572) ([bcfe23a](https://github.com/help-me-mom/ng-mocks/commit/bcfe23ab53a87a92529ddb30bb07618cbaab590c))
* **core:** broken query selectors are properly normalized [#567](https://github.com/help-me-mom/ng-mocks/issues/567) ([9c1ea70](https://github.com/help-me-mom/ng-mocks/commit/9c1ea70564f11323337646a6d74ebbddc8965a31))
* **default-mock:** supports an array with declarations [#568](https://github.com/help-me-mom/ng-mocks/issues/568) ([5d3b43e](https://github.com/help-me-mom/ng-mocks/commit/5d3b43e91db0a8e8a40dedc024a40cbd76225575))
* **default-mock:** supports generic type in array signature [#583](https://github.com/help-me-mom/ng-mocks/issues/583) ([c925818](https://github.com/help-me-mom/ng-mocks/commit/c925818e13086e402f79fa49c39e012567d7b52a))
* **faster:** supports directives and components without selectors [#576](https://github.com/help-me-mom/ng-mocks/issues/576) ([599c7d5](https://github.com/help-me-mom/ng-mocks/commit/599c7d518cbf280da85a73aa2a1c23ce85d74523))
* **mock-render:** allowing to disable flush TestBed warning ([6131ecb](https://github.com/help-me-mom/ng-mocks/commit/6131ecbf3f45205ec059184819a9ce68c81e1502))
* **mock-render:** providing a MockRenderFactory in order to reuse the same middleware component ([79fa336](https://github.com/help-me-mom/ng-mocks/commit/79fa3368798eaf9e49c92201a9b6a693e5f63e8b))


### Performance Improvements

* **core:** switching internal stack to an array instead of a set ([24c4bfd](https://github.com/help-me-mom/ng-mocks/commit/24c4bfd7b514b2ed38497039853a5958c721cff8))

# [12.0.0](https://github.com/help-me-mom/ng-mocks/compare/v11.11.2...v12.0.0) (2021-05-13)


### Features

* official support of Angular 12 ([d63c34f](https://github.com/help-me-mom/ng-mocks/commit/d63c34ffc720573e7c92f81cda557f05e471abb7))


### BREAKING CHANGES

* auto spy should be installed via ngMocks.autoSpy

## [11.11.2](https://github.com/help-me-mom/ng-mocks/compare/v11.11.1...v11.11.2) (2021-05-13)


### Bug Fixes

* **core:** properly handling Sanitizer and DomSanitizer [#538](https://github.com/help-me-mom/ng-mocks/issues/538) ([fb51bb4](https://github.com/help-me-mom/ng-mocks/commit/fb51bb478593c22ed436c896980244d45fd796ed))
* **mock-render:** detectChanges flag has to be provided to suppress render ([8195eeb](https://github.com/help-me-mom/ng-mocks/commit/8195eeb7e4dbeeac71061a9ac94b1436f7cfdb0c))

## [11.11.1](https://github.com/help-me-mom/ng-mocks/compare/v11.11.0...v11.11.1) (2021-05-09)


### Bug Fixes

* **mock-render:** binds all inputs on no params [#522](https://github.com/help-me-mom/ng-mocks/issues/522) ([dd5abba](https://github.com/help-me-mom/ng-mocks/commit/dd5abba942f8e51f61542dec10b67aaa94a24513))

# [11.11.0](https://github.com/help-me-mom/ng-mocks/compare/v11.10.1...v11.11.0) (2021-05-09)


### Bug Fixes

* **mock-builder:** overrides mock modules for platform [#435](https://github.com/help-me-mom/ng-mocks/issues/435) ([bf469bc](https://github.com/help-me-mom/ng-mocks/commit/bf469bc3085d2b4ab4d65dec3b076e306d7ee5d3))
* **mock-builder:** respecting forward-ref and modules with providers [#312](https://github.com/help-me-mom/ng-mocks/issues/312) ([4a099b8](https://github.com/help-me-mom/ng-mocks/commit/4a099b80c46397810a17e876e3a13fb2d6484648))
* overrides as functions are properly cloned [#455](https://github.com/help-me-mom/ng-mocks/issues/455) ([9310d34](https://github.com/help-me-mom/ng-mocks/commit/9310d34e9106ac6866092bd3a6d5c33748eb3b4c))
* skipping wrong query selectors [#445](https://github.com/help-me-mom/ng-mocks/issues/445) ([6750939](https://github.com/help-me-mom/ng-mocks/commit/6750939376f5f1fcaa11f03f822cbe4aefbbf59b))
* supporting new structure of lView ([8d3cadf](https://github.com/help-me-mom/ng-mocks/commit/8d3cadfafe1a21d129c57cd562236f92a514d59b))
* **#333:** register mock components with entryComponents ([3a53431](https://github.com/help-me-mom/ng-mocks/commit/3a53431a22b731f53d245bf8ef7021c97db1df65)), closes [#333](https://github.com/help-me-mom/ng-mocks/issues/333)


### Features

* **faster:** supports MockRender in beforeAll [#488](https://github.com/help-me-mom/ng-mocks/issues/488) ([df4418c](https://github.com/help-me-mom/ng-mocks/commit/df4418c60382e9ce89defbdd0ffdc1a3728d39a7))
* **mock-builder:** accepts arrays in params [#386](https://github.com/help-me-mom/ng-mocks/issues/386) ([c8d8e40](https://github.com/help-me-mom/ng-mocks/commit/c8d8e40be503cce5d580ca4d64717d4ebf9c5114))
* **mock-render:** generates tpl only for provided inputs and outputs [#434](https://github.com/help-me-mom/ng-mocks/issues/434) ([23d45a2](https://github.com/help-me-mom/ng-mocks/commit/23d45a2f4c9f191ff6edcec8d985dba20c9a4ceb))
* **mock-render:** throws on wrong usage [#488](https://github.com/help-me-mom/ng-mocks/issues/488) ([b4a62bc](https://github.com/help-me-mom/ng-mocks/commit/b4a62bc5f594606db07de04f63c2bef44f57b2e2))
* almost all ngMocks helpers support css selectors [#317](https://github.com/help-me-mom/ng-mocks/issues/317) ([b348842](https://github.com/help-me-mom/ng-mocks/commit/b348842033bddb1ab82e57a62c0fc1a4e7940feb))

## [11.10.1](https://github.com/help-me-mom/ng-mocks/compare/v11.10.0...v11.10.1) (2021-04-12)


### Bug Fixes

* **#354:** better error instead of is not in JIT mode ([45f05fb](https://github.com/help-me-mom/ng-mocks/commit/45f05fb94e86487ea0c5c40fe024b16b2ca7803a)), closes [#354](https://github.com/help-me-mom/ng-mocks/issues/354)
* **#377:** respect of providedIn in Injectable ([91aba4b](https://github.com/help-me-mom/ng-mocks/commit/91aba4bd33ce67d37c727bc2e8b29d90e3cb42e1)), closes [#377](https://github.com/help-me-mom/ng-mocks/issues/377)

# [11.10.0](https://github.com/help-me-mom/ng-mocks/compare/v11.9.1...v11.10.0) (2021-04-04)


### Bug Fixes

* **#316:** better support for typeIn and ngModel ([7d03c2d](https://github.com/help-me-mom/ng-mocks/commit/7d03c2dbe770bab188370fb96d0b4b6b5e18cbe5)), closes [#316](https://github.com/help-me-mom/ng-mocks/issues/316)
* **#320:** full implementation of ngMocks.touch and ngMocks.change ([fd81409](https://github.com/help-me-mom/ng-mocks/commit/fd81409591d67c931f5686fd23210829179b8e75)), closes [#320](https://github.com/help-me-mom/ng-mocks/issues/320)
* **#324:** smarter touches and changes ([fa418d0](https://github.com/help-me-mom/ng-mocks/commit/fa418d0440876a9eab55564e75e3807b9a60687c)), closes [#324](https://github.com/help-me-mom/ng-mocks/issues/324)


### Features

* **#314:** ngMocks.formatText ([fa3cea7](https://github.com/help-me-mom/ng-mocks/commit/fa3cea73f5709fbc03ae2a8999281876289ccd43)), closes [#314](https://github.com/help-me-mom/ng-mocks/issues/314)
* **#315:** ngMocks.trigger and ngMocks.click ([2ae6e5a](https://github.com/help-me-mom/ng-mocks/commit/2ae6e5ab0de6f1e3505cf26ac5752a63a458e059)), closes [#315](https://github.com/help-me-mom/ng-mocks/issues/315)

## [11.9.1](https://github.com/help-me-mom/ng-mocks/compare/v11.9.0...v11.9.1) (2021-03-14)


### Bug Fixes

* supporting schematics for updates ([8e30404](https://github.com/help-me-mom/ng-mocks/commit/8e3040487ef9bf1889a1117718fb0b593f2c38fc))

# [11.9.0](https://github.com/help-me-mom/ng-mocks/compare/v11.8.0...v11.9.0) (2021-02-27)


### Bug Fixes

* **#305:** better injection of NgControl ([f85f497](https://github.com/help-me-mom/ng-mocks/commit/f85f497f0dab32363e67980a9f1dc37b0b321208)), closes [#305](https://github.com/help-me-mom/ng-mocks/issues/305)


### Features

* simpler tools for form controls [ngMocks.change](https://ng-mocks.sudo.eu/api/ngMocks/change) and [ngMocks.touch](https://ng-mocks.sudo.eu/api/ngMocks/touch) ([753b975](https://github.com/help-me-mom/ng-mocks/commit/753b97547b8f4ee4f7b0c2709ad3ce4d6e0961fe))

# [11.8.0](https://github.com/help-me-mom/ng-mocks/compare/v11.7.0...v11.8.0) (2021-02-25)


### Features

* find ng-container via [ngMocks.reveal](https://ng-mocks.sudo.eu/api/ngMocks/reveal) and [revealAll](https://ng-mocks.sudo.eu/api/ngMocks/revealAll) ([71390b2](https://github.com/help-me-mom/ng-mocks/commit/71390b2ceff4b812a75ffff24838f4866a4d736c)), closes [#289](https://github.com/help-me-mom/ng-mocks/issues/289)
* [ngMocks.render](https://ng-mocks.sudo.eu/api/ngMocks/render) and [.hide](https://ng-mocks.sudo.eu/api/ngMocks/hide) support debugNodes ([55a1b4c](https://github.com/help-me-mom/ng-mocks/commit/55a1b4c5e225dee691a2f80ea320c7c9336b918b))
* respect of virtual dom with [ngMocks.crawl](https://ng-mocks.sudo.eu/api/ngMocks/crawl) ([030b29f](https://github.com/help-me-mom/ng-mocks/commit/030b29f26ccd68f8c2f8fb93c8466df4675eacb4)), closes [#289](https://github.com/help-me-mom/ng-mocks/issues/289)

# [11.7.0](https://github.com/help-me-mom/ng-mocks/compare/v11.6.0...v11.7.0) (2021-02-19)


### Bug Fixes

* cannot set property 'form' of undefined ([a7b60e9](https://github.com/help-me-mom/ng-mocks/commit/a7b60e9f35b51820c0ce51061f31a33a0c2c53f2)), closes [#302](https://github.com/help-me-mom/ng-mocks/issues/302)
* correct replacement of useExisting providers ([6908e5f](https://github.com/help-me-mom/ng-mocks/commit/6908e5f7577b382ae5dfe8f3857b3f4f3e0b1959))


### Features

* improved TemplateRef [render](https://ng-mocks.sudo.eu/api/ngMocks/render) ([151ff34](https://github.com/help-me-mom/ng-mocks/commit/151ff34ee4ab7438e2a08982f643e4aca9bd22c0)), closes [#291](https://github.com/help-me-mom/ng-mocks/issues/291)

# [11.6.0](https://github.com/help-me-mom/ng-mocks/compare/v11.5.0...v11.6.0) (2021-02-14)


### Bug Fixes

* all find functions can handle undefined debug element ([397ecf8](https://github.com/help-me-mom/ng-mocks/commit/397ecf8b731cdb8aee7effd16f6d0dca536bc0f3))
* better types ([bd7f72b](https://github.com/help-me-mom/ng-mocks/commit/bd7f72b4841c1e603ddb592de53f7bd44541c208))
* correct stop of search in ivy tree ([952986e](https://github.com/help-me-mom/ng-mocks/commit/952986e89a76bb0a1effd7fe2ee030782694cce3)), closes [#298](https://github.com/help-me-mom/ng-mocks/issues/298)
* issue of useExisting and mat components ([0714da8](https://github.com/help-me-mom/ng-mocks/commit/0714da82100f38f4f34d74e77245855a09478cfa))


### Features

* find TemplateRef / ng-template ([093eea7](https://github.com/help-me-mom/ng-mocks/commit/093eea7b7a8a818f060192eb354623e3abd88b74)), closes [#290](https://github.com/help-me-mom/ng-mocks/issues/290)
* support of A12 ([4627fe2](https://github.com/help-me-mom/ng-mocks/commit/4627fe23ca496db610d8911ff6b1c1e97c6f70e8)), closes [#293](https://github.com/help-me-mom/ng-mocks/issues/293)
* **#288:** correct render for ContentChild properties ([5fec515](https://github.com/help-me-mom/ng-mocks/commit/5fec51598613422f531b60f12058563209abb929)), closes [#288](https://github.com/help-me-mom/ng-mocks/issues/288)

# [11.5.0](https://github.com/help-me-mom/ng-mocks/compare/v11.4.0...v11.5.0) (2021-01-22)


### Bug Fixes

* fixing doc urls ([5fc0ae3](https://github.com/help-me-mom/ng-mocks/commit/5fc0ae33714c761929a4e1e239a65f413ea07a5d))


### Features

* **mock-instance:** simpler interface ([0306643](https://github.com/help-me-mom/ng-mocks/commit/0306643c8bf44b4876aedf88b9375cda8490566f))

# [11.4.0](https://github.com/help-me-mom/ng-mocks/compare/v11.3.1...v11.4.0) (2021-01-17)


### Bug Fixes

* descriptor.configurable = true ([68a8751](https://github.com/help-me-mom/ng-mocks/commit/68a87510e561445c74530391afe7577ed1249d18))
* **guts:** respect ngMocks.default ([59bb586](https://github.com/help-me-mom/ng-mocks/commit/59bb58692ec3fb4119ce16f661e978aac64b3020))
* **mock-instance:** a separate config scope ([a0c930c](https://github.com/help-me-mom/ng-mocks/commit/a0c930c2825b672e820e2ffbcf1c89e49e625e26))
* **mock-module:** excludes modules with providers correctly ([b5cb39c](https://github.com/help-me-mom/ng-mocks/commit/b5cb39cd2964d4f1d3400414ed6b9a924f588986)), closes [#271](https://github.com/help-me-mom/ng-mocks/issues/271)
* **mock-render:** static selector for declarations w/o selector ([8f39d1f](https://github.com/help-me-mom/ng-mocks/commit/8f39d1feeaa849df7af3a9bc339fbd974b832c83))
* @angular/forms is optional ([bfaf495](https://github.com/help-me-mom/ng-mocks/commit/bfaf495ed68c728bdd47c54031227b1d7b6514ce))
* avoiding cache in providers' declaration ([da98414](https://github.com/help-me-mom/ng-mocks/commit/da98414fb5f908701d661c0032f7c3352a7ff5be))
* grouping similarities ([e1bc77b](https://github.com/help-me-mom/ng-mocks/commit/e1bc77baccfec41bf56227e232ba587bb802fff6))


### Features

* **ng-mocks:** ngMocks.stubMember returns passed value ([27f5404](https://github.com/help-me-mom/ng-mocks/commit/27f540469799b27c5c5d0d3e42a2f86173144a1b))
* **ng-mocks:** renaming ngMocks.default to ngMocks.global ([d9f46d3](https://github.com/help-me-mom/ng-mocks/commit/d9f46d328979235220b6a25e2101bdb8658d78de))
* **ng-mocks:** ngMocks.stubMember ([efcd175](https://github.com/help-me-mom/ng-mocks/commit/efcd175ee6b08f8ef5c549d0792141025c13fdcf))
* **ng-mocks:** ngMocks.throwOnConsole ([7b0f2f8](https://github.com/help-me-mom/ng-mocks/commit/7b0f2f81c147133f691ad520ae9707baf97785f2))
* **ng-mocks:** ngMocks.globalExclude ([bdd2821](https://github.com/help-me-mom/ng-mocks/commit/bdd2821b3881c8edfe69ce1f1c67dbf8a18b0f6e))
* **ng-mocks:** ngMocks.globalKeep ([e89b876](https://github.com/help-me-mom/ng-mocks/commit/e89b87636d13fbeb93ecfb4b2bbd4fccf7240f2e))
* **ng-mocks:** ngMocks.globalReplace ([330868f](https://github.com/help-me-mom/ng-mocks/commit/330868fe71a25faf62d07c18af49e8448b2a2d19))
* **ng-mocks:** ngMocks.globalWipe ([cb71bdb](https://github.com/help-me-mom/ng-mocks/commit/cb71bdb6557243ebe580747acf387a54dbc803d1))

## [11.3.1](https://github.com/help-me-mom/ng-mocks/compare/v11.3.0...v11.3.1) (2021-01-02)


### Bug Fixes

* declarations w/o selectors are reachable with ngMocks helpers ([ac26d81](https://github.com/help-me-mom/ng-mocks/commit/ac26d81b83feda6538b172f1927c2f9299c3ad46)), closes [#266](https://github.com/help-me-mom/ng-mocks/issues/266)

# [11.3.0](https://github.com/help-me-mom/ng-mocks/compare/v11.2.8...v11.3.0) (2021-01-01)


### Bug Fixes

* better umd support ([b9b068c](https://github.com/help-me-mom/ng-mocks/commit/b9b068c20cc3cf56b6cddea8efa28ea7f3a38316))


### Features

* **mock-render:** renders everything ([f33a132](https://github.com/help-me-mom/ng-mocks/commit/f33a1320a8cc98dd42dacb6c6cdcd5a190218580)), closes [#266](https://github.com/help-me-mom/ng-mocks/issues/266)

## [11.2.8](https://github.com/help-me-mom/ng-mocks/compare/v11.2.7...v11.2.8) (2020-12-27)


### Bug Fixes

* removal dependency on decorators ([92064d4](https://github.com/help-me-mom/ng-mocks/commit/92064d480011600cbbcee70245bda12449b4e4e5))
* removal dependency on reflect-metadata ([57cedfb](https://github.com/help-me-mom/ng-mocks/commit/57cedfb08805095481b377cf84b9fd7329acd9e4))

## [11.2.7](https://github.com/help-me-mom/ng-mocks/compare/v11.2.6...v11.2.7) (2020-12-25)


### Bug Fixes

* **mock-instance:** graceful reset after specs ([2e395df](https://github.com/help-me-mom/ng-mocks/commit/2e395dfa48192d367fd13a691925160e97bcd33c))
* **mock-instance:** supports tokens ([92abb82](https://github.com/help-me-mom/ng-mocks/commit/92abb82b3fa8e35c248dd3098fd47ab4543a3354))

## [11.2.6](https://github.com/help-me-mom/ng-mocks/compare/v11.2.5...v11.2.6) (2020-12-21)


### Bug Fixes

* **auto-spy:** in legacy parts too ([114ae22](https://github.com/help-me-mom/ng-mocks/commit/114ae227e97b4ba420feb749e270383e44f8ed2f))

## [11.2.5](https://github.com/help-me-mom/ng-mocks/compare/v11.2.4...v11.2.5) (2020-12-20)


### Bug Fixes

* **auto-spy:** as a function call instead of import ([3b7d8f7](https://github.com/help-me-mom/ng-mocks/commit/3b7d8f7f9d47c0e8804ab69dce1740a63cff55e5))

## [11.2.4](https://github.com/help-me-mom/ng-mocks/compare/v11.2.3...v11.2.4) (2020-12-13)


### Bug Fixes

* now MockRender's proxy component respects outside params changes ([9297cd1](https://github.com/help-me-mom/ng-mocks/commit/9297cd13a47d258e8180e25ac1352982801a0282))

## [11.2.3](https://github.com/help-me-mom/ng-mocks/compare/v11.2.2...v11.2.3) (2020-12-10)


### Bug Fixes

* **#246:** auto spy covers control value accessor too ([5c5b003](https://github.com/help-me-mom/ng-mocks/commit/5c5b003312b08664909f41b478806f02ca5051ee)), closes [#246](https://github.com/help-me-mom/ng-mocks/issues/246)
* **#248:** handling null and undefined in declarations ([13b9e4e](https://github.com/help-me-mom/ng-mocks/commit/13b9e4e36f500ca4de511cb125321a3d918ae5e8)), closes [#248](https://github.com/help-me-mom/ng-mocks/issues/248)
* correct overriding order for pipes ([750153d](https://github.com/help-me-mom/ng-mocks/commit/750153da57d3ad727439356daf3b86e27c7e8937))

## [11.2.2](https://github.com/help-me-mom/ng-mocks/compare/v11.2.0...v11.2.2) (2020-12-05)


### Bug Fixes

* auto-spy covers pipes with default transform ([980b4d7](https://github.com/help-me-mom/ng-mocks/commit/980b4d753f9fc8b52c790629ab82c8e9f9b1a924))

# [11.2.0](https://github.com/help-me-mom/ng-mocks/compare/v11.1.4...v11.2.0) (2020-12-04)


### Bug Fixes

* ngMocks.guts reuses mock pipes ([13dd2c9](https://github.com/help-me-mom/ng-mocks/commit/13dd2c9a13d7d4452271714a765ab0f366bb1adc)), closes [#241](https://github.com/help-me-mom/ng-mocks/issues/241)


### Features

* global configuration for default mocks ([29715f8](https://github.com/help-me-mom/ng-mocks/commit/29715f8726add098481a67d51aa6a4d12c714e03)), closes [#226](https://github.com/help-me-mom/ng-mocks/issues/226)
* impure pipes support + `.get`, `.findInstance` can find them in fixtures ([efa6337](https://github.com/help-me-mom/ng-mocks/commit/efa63379ae157c72cdb41579bc109751b3a99b65)), closes [#240](https://github.com/help-me-mom/ng-mocks/issues/240)
* now `.mock` extends by default, use `precise` flag to get old behavior ([bf576fd](https://github.com/help-me-mom/ng-mocks/commit/bf576fd6294a2359ce52c3ba6a13607447e07f99))

## [11.1.4](https://github.com/help-me-mom/ng-mocks/compare/v11.1.3...v11.1.4) (2020-11-29)


### Bug Fixes

* a contemporary example ([d0e5efc](https://github.com/help-me-mom/ng-mocks/commit/d0e5efc435f40445718d6ce64604996073b37783))

## [11.1.3](https://github.com/help-me-mom/ng-mocks/compare/v11.1.2...v11.1.3) (2020-11-26)


### Bug Fixes

* clear return statements in the docs ([44b12e4](https://github.com/help-me-mom/ng-mocks/commit/44b12e4f4db8017f5c03fd325e8a61b5fb1a2ea3))

## [11.1.2](https://github.com/help-me-mom/ng-mocks/compare/v11.1.1...v11.1.2) (2020-11-25)


### Bug Fixes

* issue with mock multi token providers ([774f171](https://github.com/help-me-mom/ng-mocks/commit/774f171a907789829c4b4c7387b88e4824c29472))


### Performance Improvements

* cc cognitive complexity ([8ac1fac](https://github.com/help-me-mom/ng-mocks/commit/8ac1fac6eff12b72611674a355e20f10304f3dac))
* cc cognitive complexity ([7f677f4](https://github.com/help-me-mom/ng-mocks/commit/7f677f4b1641bc2a4cf052f2080356de61ec6da8))
* cc cognitive complexity ([3d0e118](https://github.com/help-me-mom/ng-mocks/commit/3d0e118ebc7d839c5c96590d9145b19b10c0574a))
* cc cognitive complexity ([11859ad](https://github.com/help-me-mom/ng-mocks/commit/11859adcb43f51be73c3b685bf641a14ff07be76))
* cc cognitive complexity ([74783a9](https://github.com/help-me-mom/ng-mocks/commit/74783a9f26b977feae2184e9e2ef98282e996c0e))
* cc complex logical expression ([b7c1b76](https://github.com/help-me-mom/ng-mocks/commit/b7c1b76dec7d5cbdf21ed4bc00f662ac5780e526))
* cc duplicates ([4e81ff9](https://github.com/help-me-mom/ng-mocks/commit/4e81ff97d74e0fd94bae00fd553f2210c49246b8))
* cc duplicates ([73f607a](https://github.com/help-me-mom/ng-mocks/commit/73f607a2aa4828fd51b71119624e1057adcccc5e))
* cc duplicates ([6bebb6b](https://github.com/help-me-mom/ng-mocks/commit/6bebb6b119c9569880c750810020aee9b9373163))
* cc duplicates ([f258991](https://github.com/help-me-mom/ng-mocks/commit/f25899140ebb7696bf9be3394a8ff84db99768c0))
* cc duplicates ([8553dcb](https://github.com/help-me-mom/ng-mocks/commit/8553dcb3e2ca464fb11837c6032fdb0154d84f36))

## [11.1.1](https://github.com/help-me-mom/ng-mocks/compare/v11.1.0...v11.1.1) (2020-11-21)


### Bug Fixes

* latest typescript ([e976ed9](https://github.com/help-me-mom/ng-mocks/commit/e976ed928ed52726365e7dbe48c842108490af30))

# [11.1.0](https://github.com/help-me-mom/ng-mocks/compare/v11.0.0...v11.1.0) (2020-11-20)


### Features

* overrides for MockService ([6492a3e](https://github.com/help-me-mom/ng-mocks/commit/6492a3ee9c984111465555e62a3327d2389e5b84))

# [11.0.0](https://github.com/help-me-mom/ng-mocks/compare/v10.5.4...v11.0.0) (2020-11-15)


### Bug Fixes

* removing deprecations ([2625352](https://github.com/help-me-mom/ng-mocks/commit/262535265cf09e151e7a578f1325fd7cd8067352))
* respecting internals vs externals ([d4abf41](https://github.com/help-me-mom/ng-mocks/commit/d4abf41d996763fdb90ec77992055ed5164d9081)), closes [#44](https://github.com/help-me-mom/ng-mocks/issues/44)


### Features

* angular 11 support ([eef7b94](https://github.com/help-me-mom/ng-mocks/commit/eef7b94381a5cd1da4468ea9364ead480a62aa10))


### BREAKING CHANGES

* respects internals vs externals, to access them use guts or MockBuilder
* removed NG_GUARDS, use NG_MOCKS_GUARDS
* removed NG_INTERCEPTORS, use NG_MOCKS_INTERCEPTORS
* removed custom meta in MockComponent
* removed MockHelper, use ngMocks
* A11

## [10.5.4](https://github.com/help-me-mom/ng-mocks/compare/v10.5.3...v10.5.4) (2020-11-14)


### Bug Fixes

* better handling of double decorations ([60bbebc](https://github.com/help-me-mom/ng-mocks/commit/60bbebc506325faa236b29249d686cbae17e5569))
* flex behavior for a mock pipe ([9769061](https://github.com/help-me-mom/ng-mocks/commit/97690614511753dc8cb5bcf6dcbc4d57ca9f3eb3))
* searching for things in default fixture ([17b5208](https://github.com/help-me-mom/ng-mocks/commit/17b5208afcc50ac2705f15bc6fd9c016eda627ce))

## [10.5.3](https://github.com/help-me-mom/ng-mocks/compare/v10.5.2...v10.5.3) (2020-11-07)


### Bug Fixes

* an example how to handle "TypeError: Cannot read property 'subscribe' of undefined" ([6501a87](https://github.com/help-me-mom/ng-mocks/commit/6501a87b7ea433c9250ae7805dd2a7f8d2a4d063)), closes [#226](https://github.com/help-me-mom/ng-mocks/issues/226)
* info how to solve "type is part of the declarations of 2 modules" ([f5ee1bc](https://github.com/help-me-mom/ng-mocks/commit/f5ee1bcfde02443ff4fadb0ca1f357f02cdeb610))
* mock-render proxy ([eaeabba](https://github.com/help-me-mom/ng-mocks/commit/eaeabba28897ea29b2f58109c193a27bf5278518))
* relaxed signature of MockInstance ([dccaa2d](https://github.com/help-me-mom/ng-mocks/commit/dccaa2d93f671474aedc76de381ff8546310a55f))

## [10.5.2](https://github.com/help-me-mom/ng-mocks/compare/v10.5.1...v10.5.2) (2020-11-04)


### Bug Fixes

* keeping root providers for kept modules ([dc078af](https://github.com/help-me-mom/ng-mocks/commit/dc078af4b85e9e57b17091c21b11d670960f95df)), closes [#222](https://github.com/help-me-mom/ng-mocks/issues/222)
* providing a root service as it is for kept declarations ([e5486e6](https://github.com/help-me-mom/ng-mocks/commit/e5486e6b29e39ee403aa3f514b7671f3fa442b58)), closes [#222](https://github.com/help-me-mom/ng-mocks/issues/222)
* respecting mock keep switch in nested modules ([2f185fb](https://github.com/help-me-mom/ng-mocks/commit/2f185fb9ca7be3d96abb14e37f700d76826a13de))
* support of ngOnChanges from OnChanges interface ([820dc94](https://github.com/help-me-mom/ng-mocks/commit/820dc946c0c4963c1ea715584471d25ff44e6c60))

## [10.5.1](https://github.com/help-me-mom/ng-mocks/compare/v10.5.0...v10.5.1) (2020-11-01)


### Bug Fixes

* mocking custom deps of providers ([87da53b](https://github.com/help-me-mom/ng-mocks/commit/87da53b646bdb0cdb30ddf4c87d3348e87b176ee))
* providing MockProvider and its docs ([ecfb15d](https://github.com/help-me-mom/ng-mocks/commit/ecfb15de2bd6f0fd308a10a4cd907775df994bdd))

# [10.5.0](https://github.com/help-me-mom/ng-mocks/compare/v10.4.0...v10.5.0) (2020-10-30)


### Bug Fixes

* mocking token more intelligently ([0f7cc0c](https://github.com/help-me-mom/ng-mocks/commit/0f7cc0c0a6513d208c5e63602c643ef1764ff7d4))
* supporting null as keepDeclaration of MockBuilder ([5f44445](https://github.com/help-me-mom/ng-mocks/commit/5f44445ebccf99fab62c21d6199af9c590408659))
* supporting pipes in providers ([6e252e8](https://github.com/help-me-mom/ng-mocks/commit/6e252e81c818c7cf88f8945304edc8d2f67cbd68)), closes [#218](https://github.com/help-me-mom/ng-mocks/issues/218)


### Features

* detecting global providers and mocking them ([a36a9df](https://github.com/help-me-mom/ng-mocks/commit/a36a9df46788ae9236f5e2f61aa39b86b58eceb2))
* exclude feature for ngMocks.guts ([1886fd1](https://github.com/help-me-mom/ng-mocks/commit/1886fd1894e3180bd43b7f868931c0e7fe83b852))
* token to exclude all guards ([7068784](https://github.com/help-me-mom/ng-mocks/commit/7068784541c6a0ec1ca90b38cb4169ec373dd5e7))
* token to exclude all interceptors ([660f4c4](https://github.com/help-me-mom/ng-mocks/commit/660f4c413eb90796eb79c126e7614677e87b5b4c))

# [10.4.0](https://github.com/help-me-mom/ng-mocks/compare/v10.3.0...v10.4.0) (2020-10-24)


### Features

* exportAll flag for modules ([5f8835c](https://github.com/help-me-mom/ng-mocks/commit/5f8835c365db3f0ab44ce698d4b1ada2cc3137bb))
* ngMocks.guts for easy start ([d19f958](https://github.com/help-me-mom/ng-mocks/commit/d19f95809a9e5802f201ddce31372deecf95393d))
* supporting fixture in ngMocks.find ([26da8a4](https://github.com/help-me-mom/ng-mocks/commit/26da8a47033897f8fae31e387bfdac29aec05dd1))


## [10.3.0](https://github.com/help-me-mom/ng-mocks/compare/v10.2.1...v10.3.0) (2020-10-18)


### Features

* ngMocks.faster execution of test suites ([a077d15](https://github.com/help-me-mom/ng-mocks/commit/a077d158b5d47549ef84de6af3b388659e103892))

### [10.2.1](https://github.com/help-me-mom/ng-mocks/compare/v10.2.0...v10.2.1) (2020-10-10)


### Bug Fixes

* builds with proper mappings ([72ed700](https://github.com/help-me-mom/ng-mocks/commit/72ed700e3570d3b65494019fc8a7c32513165fa7))
* mocking private service in component ([ab43a43](https://github.com/help-me-mom/ng-mocks/commit/ab43a438902dc01a75a16b82a6cbd2ef50b8c252)), closes [#198](https://github.com/help-me-mom/ng-mocks/issues/198)
* more intelligent overrides ([b17ff7f](https://github.com/help-me-mom/ng-mocks/commit/b17ff7ffedbda0867e7c6d7cdd06ffb70ea19e2a))
* more restricted stub signature ([fc179db](https://github.com/help-me-mom/ng-mocks/commit/fc179dbb5402aef4b915d20e8cb09bccf28bacdd))
* performance degradation caused by .exclude feature ([3bf29ad](https://github.com/help-me-mom/ng-mocks/commit/3bf29ad9199169a33be6ba94f44a2d52176122a3))
* support of modules with providers in MockBuilder ([e0250e0](https://github.com/help-me-mom/ng-mocks/commit/e0250e04028e781a6ebb6c43f5d138b1660c8569)), closes [#197](https://github.com/help-me-mom/ng-mocks/issues/197)

## [10.2.0](https://github.com/help-me-mom/ng-mocks/compare/v10.1.3...v10.2.0) (2020-10-03)


### Features

* angular 11 support ([af50a72](https://github.com/help-me-mom/ng-mocks/commit/af50a720c7a821fec1e1aa5df773e04e33bef390))
* exclude feature in MockBuilder ([d839f27](https://github.com/help-me-mom/ng-mocks/commit/d839f2747cff9433fbbddeb34bb83943e096231d)), closes [#175](https://github.com/help-me-mom/ng-mocks/issues/175)
* mocked providers for kept declarations ([062d147](https://github.com/help-me-mom/ng-mocks/commit/062d147c0ccadce2621003c7e0c6f6143acc80b8)), closes [#172](https://github.com/help-me-mom/ng-mocks/issues/172)


### Bug Fixes

* cache break of MockComponent ([4b0ea25](https://github.com/help-me-mom/ng-mocks/commit/4b0ea25f7dbeac68433ce79460f12fdab57367c9)), closes [#96](https://github.com/help-me-mom/ng-mocks/issues/96)
* generic type constraint for ngMocks.stub tedious to write ([cccd96d](https://github.com/help-me-mom/ng-mocks/commit/cccd96d47e6ce3dc8277970d4ad0608d9b64f1a6)), closes [#166](https://github.com/help-me-mom/ng-mocks/issues/166)

### [10.1.3](https://github.com/help-me-mom/ng-mocks/compare/v10.1.2...v10.1.3) (2020-09-13)


### Bug Fixes

* cannot combine @Input decorators with query decorators ([7cda85d](https://github.com/help-me-mom/ng-mocks/commit/7cda85d385b140248d44adb25ae95b1914ca1c5f)), closes [#181](https://github.com/help-me-mom/ng-mocks/issues/181)
* respecting initialization of providers between tests ([2c7b47d](https://github.com/help-me-mom/ng-mocks/commit/2c7b47d7b9d6bdfe49596be225ddc28234265c65)), closes [#186](https://github.com/help-me-mom/ng-mocks/issues/186)

### [10.1.2](https://github.com/help-me-mom/ng-mocks/compare/v10.1.1...v10.1.2) (2020-08-09)


### Bug Fixes

* mocking getter and setters of services ([5a0ac7c](https://github.com/help-me-mom/ng-mocks/commit/5a0ac7c44d4c73d33ab4dad9ad583e31ad28ec5d)), closes [#177](https://github.com/help-me-mom/ng-mocks/issues/177)
* mocking imports after declarations ([ab3aa6f](https://github.com/help-me-mom/ng-mocks/commit/ab3aa6f91406d44cde530c0e6ec46e7af80d9b4c)), closes [#178](https://github.com/help-me-mom/ng-mocks/issues/178)

### [10.1.1](https://github.com/help-me-mom/ng-mocks/compare/v10.1.0...v10.1.1) (2020-07-21)


### Bug Fixes

* unexpected value '[object Object]' exported by the module ([148d659](https://github.com/help-me-mom/ng-mocks/commit/148d659515fae1d7653aa37c2a0880357ccf7b53)), closes [#173](https://github.com/help-me-mom/ng-mocks/issues/173)

## [10.1.0](https://github.com/help-me-mom/ng-mocks/compare/v10.0.2...v10.1.0) (2020-07-19)


### Features

* extending mocked things via MockInstance ([1ab2c9d](https://github.com/help-me-mom/ng-mocks/commit/1ab2c9d34b5a54074f9e30f4c39acd32a5f5d2c2)), closes [#170](https://github.com/help-me-mom/ng-mocks/issues/170)


### Bug Fixes

* injection of NG_VALIDATORS and NgControl ([82dd56a](https://github.com/help-me-mom/ng-mocks/commit/82dd56a78122e0dc6413d3e3d05bb345fbc0c118)), closes [#167](https://github.com/help-me-mom/ng-mocks/issues/167)

<a name="10.0.2"></a>
## [10.0.2](https://github.com/help-me-mom/ng-mocks/compare/v10.0.1...v10.0.2) (2020-07-12)


### Bug Fixes

* skipping mocking of EventManager and DomSharedStylesHost ([84b2720](https://github.com/help-me-mom/ng-mocks/commit/84b2720)), closes [#162](https://github.com/help-me-mom/ng-mocks/issues/162)



<a name="10.0.1"></a>
## [10.0.1](https://github.com/help-me-mom/ng-mocks/compare/v10.0.0...v10.0.1) (2020-07-12)


### Bug Fixes

* building es5 only that supports es2015 ([d11ed5a](https://github.com/help-me-mom/ng-mocks/commit/d11ed5a)), closes [#158](https://github.com/help-me-mom/ng-mocks/issues/158)
* respect mocks in tokens with useValue ([ccccfc6](https://github.com/help-me-mom/ng-mocks/commit/ccccfc6)), closes [#151](https://github.com/help-me-mom/ng-mocks/issues/151)
* smart injection of NG_VALUE_ACCESSOR ([ad37bf0](https://github.com/help-me-mom/ng-mocks/commit/ad37bf0)), closes [#157](https://github.com/help-me-mom/ng-mocks/issues/157)



<a name="10.0.0"></a>
# [10.0.0](https://github.com/help-me-mom/ng-mocks/compare/v9.6.4...v10.0.0) (2020-07-05)


### Features

* angular 10 support ([83debd2](https://github.com/help-me-mom/ng-mocks/commit/83debd2)), closes [#148](https://github.com/help-me-mom/ng-mocks/issues/148) [#149](https://github.com/help-me-mom/ng-mocks/issues/149)


### BREAKING CHANGES

* A10



<a name="9.6.4"></a>
## [9.6.4](https://github.com/help-me-mom/ng-mocks/compare/v9.6.3...v9.6.4) (2020-07-02)


### Bug Fixes

* respect of WithProviders without providers ([11ec9de](https://github.com/help-me-mom/ng-mocks/commit/11ec9de)), closes [#151](https://github.com/help-me-mom/ng-mocks/issues/151)



<a name="9.6.3"></a>
## [9.6.3](https://github.com/help-me-mom/ng-mocks/compare/v9.6.2...v9.6.3) (2020-06-23)


### Bug Fixes

* adding NG_VALUE_ACCESSOR only when necessary ([7f54464](https://github.com/help-me-mom/ng-mocks/commit/7f54464)), closes [#145](https://github.com/help-me-mom/ng-mocks/issues/145)



<a name="9.6.2"></a>
## [9.6.2](https://github.com/help-me-mom/ng-mocks/compare/v9.6.1...v9.6.2) (2020-06-21)


### Bug Fixes

* detection of empty modules in mock process ([7427e29](https://github.com/help-me-mom/ng-mocks/commit/7427e29)), closes [#142](https://github.com/help-me-mom/ng-mocks/issues/142)



<a name="9.6.1"></a>
## [9.6.1](https://github.com/help-me-mom/ng-mocks/compare/v9.6.0...v9.6.1) (2020-06-14)


### Bug Fixes

* better default type of MockedComponentFixture ([cca6994](https://github.com/help-me-mom/ng-mocks/commit/cca6994))



<a name="9.6.0"></a>
# [9.6.0](https://github.com/help-me-mom/ng-mocks/compare/v9.5.0...v9.6.0) (2020-06-14)


### Features

* e2e tests for all angular versions ([7bc10a7](https://github.com/help-me-mom/ng-mocks/commit/7bc10a7))
* mock-builder + lots of helpers ([6965ec0](https://github.com/help-me-mom/ng-mocks/commit/6965ec0)), closes [#44](https://github.com/help-me-mom/ng-mocks/issues/44)
* mock-render tries to mirror passed component ([cbb37ba](https://github.com/help-me-mom/ng-mocks/commit/cbb37ba)), closes [#137](https://github.com/help-me-mom/ng-mocks/issues/137)



<a name="9.5.0"></a>
# [9.5.0](https://github.com/help-me-mom/ng-mocks/compare/v9.4.0...v9.5.0) (2020-05-31)


### Bug Fixes

* ngMocks instead of MockHelper ([1db914c](https://github.com/help-me-mom/ng-mocks/commit/1db914c)), closes [#131](https://github.com/help-me-mom/ng-mocks/issues/131)
* throw a human readable error during resolve ([284e848](https://github.com/help-me-mom/ng-mocks/commit/284e848)), closes [#133](https://github.com/help-me-mom/ng-mocks/issues/133)


### Features

* ease of getting inputs and outputs ([af9a846](https://github.com/help-me-mom/ng-mocks/commit/af9a846)), closes [#129](https://github.com/help-me-mom/ng-mocks/issues/129)
* mock-service is typed and supports overrides ([805e37b](https://github.com/help-me-mom/ng-mocks/commit/805e37b)), closes [#122](https://github.com/help-me-mom/ng-mocks/issues/122)



<a name="9.4.0"></a>
# [9.4.0](https://github.com/help-me-mom/ng-mocks/compare/v9.3.0...v9.4.0) (2020-05-17)


### Bug Fixes

* better docs with current features ([c76209f](https://github.com/help-me-mom/ng-mocks/commit/c76209f))


### Features

* original instanceof and properties ([05dd90b](https://github.com/help-me-mom/ng-mocks/commit/05dd90b)), closes [#109](https://github.com/help-me-mom/ng-mocks/issues/109)



<a name="9.3.0"></a>
# [9.3.0](https://github.com/help-me-mom/ng-mocks/compare/v9.2.0...v9.3.0) (2020-05-10)


### Bug Fixes

* correct mocking of xxxChild(ren) decorators ([de7b8c3](https://github.com/help-me-mom/ng-mocks/commit/de7b8c3)), closes [#109](https://github.com/help-me-mom/ng-mocks/issues/109)
* improved helpers and documentation ([9ef24a0](https://github.com/help-me-mom/ng-mocks/commit/9ef24a0))
* more friendly return type of mock-render ([f4a3b79](https://github.com/help-me-mom/ng-mocks/commit/f4a3b79))
* remove usage of unknown ([26dfdb8](https://github.com/help-me-mom/ng-mocks/commit/26dfdb8))


### Features

* MockHelper with find, findAll and OrFail ([ecc4ac7](https://github.com/help-me-mom/ng-mocks/commit/ecc4ac7))
* providers for MockRender ([cb656b7](https://github.com/help-me-mom/ng-mocks/commit/cb656b7)), closes [#102](https://github.com/help-me-mom/ng-mocks/issues/102)
* support injection a library-related service mocker ([e6be694](https://github.com/help-me-mom/ng-mocks/commit/e6be694)), closes [#87](https://github.com/help-me-mom/ng-mocks/issues/87) [#103](https://github.com/help-me-mom/ng-mocks/issues/103)
* type-safe MockRender ([3bfe7bf](https://github.com/help-me-mom/ng-mocks/commit/3bfe7bf))



<a name="9.2.0"></a>
# 9.2.0 (2020-03-28)


### Bug Fixes

* respect of all parents ([b119547](https://github.com/help-me-mom/ng-mocks/commit/b119547))



<a name="9.1.0"></a>
# 9.1.0 (2020-03-21)


### Features

* Base class for directives and components ([f47853e](https://github.com/help-me-mom/ng-mocks/commit/f47853e))
* MockService ([62a87ea](https://github.com/help-me-mom/ng-mocks/commit/62a87ea))
* **mock-render:** option to detectChanges or not ([236b9e0](https://github.com/help-me-mom/ng-mocks/commit/236b9e0))



<a name="9.0.0"></a>
# 9.0.0 (2020-02-11)



<a name="8.1.0"></a>
# 8.1.0 (2019-07-17)


### Bug Fixes

* es2015 class declaration method mocking ([1286b10](https://github.com/help-me-mom/ng-mocks/commit/1286b10))



<a name="8.0.0"></a>
# 8.0.0 (2019-06-03)


### Features

* angular 8 ([29a5203](https://github.com/help-me-mom/ng-mocks/commit/29a5203))



<a name="7.8.0"></a>
# 7.8.0 (2019-05-14)


### Features

* **51:** Add mocked entry components to mocked modules ([a321b14](https://github.com/help-me-mom/ng-mocks/commit/a321b14))



<a name="7.7.2"></a>
## 7.7.2 (2019-04-26)



<a name="7.7.1"></a>
## 7.7.1 (2019-04-23)


### Bug Fixes

* **49:** stop caching mocked pipes ([058d66e](https://github.com/help-me-mom/ng-mocks/commit/058d66e))



<a name="7.7.0"></a>
# 7.7.0 (2019-03-15)



<a name="7.6.0"></a>
# 7.6.0 (2019-02-26)



<a name="7.5.0"></a>
# 7.5.0 (2019-01-29)



<a name="7.4.0"></a>
# 7.4.0 (2018-12-22)



<a name="7.3.0"></a>
# 7.3.0 (2018-12-18)



<a name="7.2.0"></a>
# 7.2.0 (2018-12-07)



<a name="7.1.3"></a>
## 7.1.3 (2018-12-02)



<a name="7.1.2"></a>
## 7.1.2 (2018-11-26)



<a name="7.1.1"></a>
## 7.1.1 (2018-11-06)



<a name="7.1.0"></a>
# 7.1.0 (2018-11-01)


### Bug Fixes

* trim innerText that was getting a new line from a div ([f883ad0](https://github.com/help-me-mom/ng-mocks/commit/f883ad0))



<a name="7.0.1"></a>
## 7.0.1 (2018-10-26)


### Bug Fixes

* package-lock out of sync ([6fe7d36](https://github.com/help-me-mom/ng-mocks/commit/6fe7d36))



<a name="7.0.0"></a>
# 7.0.0 (2018-10-26)



<a name="6.3.0"></a>
# 6.3.0 (2018-10-17)


### Features

* **MockDirective:** added the ability to use ViewChild/ViewChildren etc with MockDirective ([8853e87](https://github.com/help-me-mom/ng-mocks/commit/8853e87))



<a name="6.2.3"></a>
## 6.2.3 (2018-10-02)


### Bug Fixes

* **MockPlural:** removing generic type from MockComponents, Directives, and Pipes ([919a06c](https://github.com/help-me-mom/ng-mocks/commit/919a06c))



<a name="6.2.2"></a>
## 6.2.2 (2018-10-02)


### Bug Fixes

* **MockModule:** Never mock CommonModule ([119dd80](https://github.com/help-me-mom/ng-mocks/commit/119dd80))



<a name="6.2.1"></a>
## 6.2.1 (2018-08-28)



<a name="6.2.0"></a>
# 6.2.0 (2018-08-28)


### Features

* add a MockedComponent type ([fe547af](https://github.com/help-me-mom/ng-mocks/commit/fe547af))



<a name="6.1.0"></a>
# 6.1.0 (2018-06-04)


### Features

* support structural directives ([050e70c](https://github.com/help-me-mom/ng-mocks/commit/050e70c))



<a name="6.0.1"></a>
## 6.0.1 (2018-05-15)


### Bug Fixes

* package json peer dep version range ([8ad3834](https://github.com/help-me-mom/ng-mocks/commit/8ad3834))



<a name="6.0.0"></a>
# 6.0.0 (2018-05-14)


### Features

* support angular 6 and test 5 & 6 in travis ([5bc9331](https://github.com/help-me-mom/ng-mocks/commit/5bc9331))



<a name="5.3.0"></a>
# 5.3.0 (2018-04-05)


### Features

* MockOf - Include mocked class names in mock class names ([8b149f5](https://github.com/help-me-mom/ng-mocks/commit/8b149f5))



<a name="5.2.0"></a>
# 5.2.0 (2018-03-30)


### Features

* Use Angular annotation resolvers ([4050d10](https://github.com/help-me-mom/ng-mocks/commit/4050d10))



<a name="5.1.0"></a>
# 5.1.0 (2018-03-25)


### Bug Fixes

* Add a null check for decorator args ([1058044](https://github.com/help-me-mom/ng-mocks/commit/1058044))


### Features

* Support Angular propDecorators inputs and outputs ([add374d](https://github.com/help-me-mom/ng-mocks/commit/add374d))



<a name="5.0.0"></a>
# 5.0.0 (2018-03-25)


### Bug Fixes

* Fix bad return value from mock-directive ([4659a32](https://github.com/help-me-mom/ng-mocks/commit/4659a32))
* multiple decorators on an input ([13874b9](https://github.com/help-me-mom/ng-mocks/commit/13874b9))
* Outdated package-lock ([7623e98](https://github.com/help-me-mom/ng-mocks/commit/7623e98))


### Features

* add functions to mass mock ([fee5a03](https://github.com/help-me-mom/ng-mocks/commit/fee5a03))
* Cleanup exports and export MockDeclaration from MockModule ([9fe2bb1](https://github.com/help-me-mom/ng-mocks/commit/9fe2bb1))
* mock directives now have event emitter bound outputs ([bac1ca5](https://github.com/help-me-mom/ng-mocks/commit/bac1ca5))



<a name="5.0.0-rc5"></a>
# 5.0.0-rc5 (2018-03-07)


### Bug Fixes

* package json typings location ([5f6fde0](https://github.com/help-me-mom/ng-mocks/commit/5f6fde0))



<a name="5.0.0-rc4"></a>
# 5.0.0-rc4 (2018-03-07)



<a name="5.0.0-rc3"></a>
# 5.0.0-rc3 (2018-03-07)


### Bug Fixes

* integrate mock-pipe ([d747517](https://github.com/help-me-mom/ng-mocks/commit/d747517))
* mock_directive integration ([7f02f7b](https://github.com/help-me-mom/ng-mocks/commit/7f02f7b))


### Features

* merge in mock-module ([05eaebe](https://github.com/help-me-mom/ng-mocks/commit/05eaebe))
* support inputs and outputs from extended components ([fc46838](https://github.com/help-me-mom/ng-mocks/commit/fc46838))



<a name="5.0.0-rc1"></a>
# 5.0.0-rc1 (2018-02-10)


### Bug Fixes

* add reflect-metadata back to devDeps ([385c9c4](https://github.com/help-me-mom/ng-mocks/commit/385c9c4))
* Add support for directives with a different kind of meta ([0bd38cc](https://github.com/help-me-mom/ng-mocks/commit/0bd38cc))
* add testbed test that exposed now fixed issue ([610cbdc](https://github.com/help-me-mom/ng-mocks/commit/610cbdc))
* forgot how to use js reduce ([de518d4](https://github.com/help-me-mom/ng-mocks/commit/de518d4))
* instantiate event emitters in component constructor ([fb4b97d](https://github.com/help-me-mom/ng-mocks/commit/fb4b97d))
* module exports is now all declarations ([fbb0e73](https://github.com/help-me-mom/ng-mocks/commit/fbb0e73))
* output binding ([59f476d](https://github.com/help-me-mom/ng-mocks/commit/59f476d))
* works with component w/o inputs or outputs ([b3d38e7](https://github.com/help-me-mom/ng-mocks/commit/b3d38e7))


### Features

* add exportAs and alias support ([14a1474](https://github.com/help-me-mom/ng-mocks/commit/14a1474))
* add support for exportAs and input aliases ([9b42a21](https://github.com/help-me-mom/ng-mocks/commit/9b42a21))
* Adding angular 2 compatibility and moving to peerDependency ([#3](https://github.com/help-me-mom/ng-mocks/issues/3)) ([4bd93db](https://github.com/help-me-mom/ng-mocks/commit/4bd93db))
* component mock implements control value accessor to support ngModel binding ([67ea7c4](https://github.com/help-me-mom/ng-mocks/commit/67ea7c4))
* initial implementation ([893f83b](https://github.com/help-me-mom/ng-mocks/commit/893f83b))
* memoize function by arg ([031e3a6](https://github.com/help-me-mom/ng-mocks/commit/031e3a6))
* memoize function by arg ([cac00b3](https://github.com/help-me-mom/ng-mocks/commit/cac00b3))
* mock module providers ([49b2272](https://github.com/help-me-mom/ng-mocks/commit/49b2272))
* Upgrade to angular 5 and pull in testbed for tests ([7df64a8](https://github.com/help-me-mom/ng-mocks/commit/7df64a8))
