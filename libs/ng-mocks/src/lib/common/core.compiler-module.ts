import { NgModule } from '@angular/core';

// Use the application compiler's module metadata. Both engines can add ɵinj.
class CompilerModule {}
NgModule()(CompilerModule);

const compilerModule: typeof CompilerModule & { ɵmod?: unknown } = CompilerModule;
export default compilerModule;
