import { serveScripts } from '@mandor/runner/script-worker';

// The thread every script of a run goes into, beside the program: a script is text of a person,
// and here it runs against a clock and a ceiling of memory that the program can cut.
serveScripts();
