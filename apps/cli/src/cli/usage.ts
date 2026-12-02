/** What `mandor` and `mandor --help` print. */
export const MAIN_USAGE = `Usage: mandor <command> [options]

Commands:
  run <address>   Run a collection, a folder or a request of Mandor Request
  ls [address]    List the workspaces of this machine, with what each one holds

Options:
  -h, --help      Show this help
  -v, --version   Show the version

It runs from any folder and reads the origins Mandor shows on this machine. On a machine
without Mandor, like a CI job, point it at a repo with --repo <dir>.

Run "mandor <command> --help" for the options of a command.
`;

/** What `mandor run --help` prints. */
export const RUN_USAGE = `Usage: mandor run <address> [options]
       mandor run --id <id> [options]

Sends the requests under the address one after the other, in the order the app shows them,
runs their scripts and tests, and exits with a code that says how it went. Only the
collections of Mandor Request run.

The address names a workspace, a collection, its folders and a request by the names the app
shows, joined with "/": "Payments/Orders/Create order". "mandor ls" prints every name and id.

What to run:
  --id <id>                Name the target by its id instead, as "mandor ls" prints it
  --tags <list>            Run only the requests with one of these tags
  --exclude-tags <list>    Leave out the requests with one of these tags
  --bail                   Stop at the first request that does not pass
  --no-scripts             Send the requests without running their scripts

Values:
  --env <name>             Resolve against this environment, by name or id
                           (default: the default environment of the workspace)
  --var <name=value>       Set a variable for the run, above every other

Network:
  --cacert <file>          Trust the authority in this PEM file, beside the bundled ones
  --insecure               Send without verifying the certificate of the server

Output:
  --json                   Print the run as one JSON document on stdout, for a program,
                           instead of the report for a person
  --out <dir>              Write the reports for CI into this folder:
                           mandor-results.json and mandor-junit.xml
  --reporter <list>        Write only these of them: json, junit

Where the collections are (default: the origins Mandor shows on this machine):
  --origin <name>          Read only the origin with this name
  --repo <dir>             Read the repo in this folder instead, as on a machine without
                           Mandor, like a CI job

  -h, --help               Show this help

--var, --cacert and --repo repeat; --tags, --exclude-tags and --reporter also take several
names with commas. The report for a person is drawn live in a terminal, and plain in a pipe
or a CI job; NO_COLOR turns its colors off.

Examples:
  mandor run "Payments/Orders"
  mandor run Payments/Orders --env Staging --var token=$API_TOKEN
  mandor run Payments --tags smoke --exclude-tags slow --bail
  mandor run --id payments/orders/create --json
  mandor run Payments/Orders --out reports --reporter junit

Variables from the process:
  A variable the environment or the globals declare can also come from the environment of the
  process, as MANDOR_VAR_<NAME>: the name in capitals, every character that is not a letter or
  a digit turned into "_" (api-key is MANDOR_VAR_API_KEY). --var wins over it.
  A value marked secret stays in the app that keeps it: a run gets it only from --var or from
  MANDOR_VAR_<NAME>, and no report prints it. Without one, {{name}} is sent as written.

Exit codes:
  0    every request answered and every test passed
  1    a request or a test failed, or a file under the address could not be read
  2    the command is written wrong, or the address matches nothing or more than one thing
  130  the run was cut with Ctrl+C
`;

/** What `mandor ls --help` prints. */
export const LIST_USAGE = `Usage: mandor ls [address] [options]

Lists the workspaces of Mandor Request and Mandor Realtime on this machine as a tree: their
collections, folders and requests, the method and tags of each request, and the id of each
one for "mandor run --id".

Options:
  --json            Print the listing as one JSON document, for a program
  --origin <name>   Read only the origin with this name
  --repo <dir>      Read the repo in this folder instead of the origins of this machine,
                    as on one without Mandor, like a CI job; repeatable
  -h, --help        Show this help

Examples:
  mandor ls
  mandor ls Payments/Orders
  mandor ls --json
`;
