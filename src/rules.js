// Paths only vulnerability scanners ask for. DEFAULT is safe for almost any app; STRICT adds data and config file
// types that some apps do serve (sitemap.xml, manifest.json), for apps that serve none.

const DOT_SEGMENT = /\/\./; // /.env, /2023/.env, /.git/config, /.github/workflows/main.yml

// Server scripts a Node app never runs, also with a path after them (/index.php/_environment)
const SCRIPT_FILES = /\.(php\d?|aspx?|jsp|cgi)(\/|$)/i;

// Secret and backup files no app should serve
const SECRET_FILES = /\.(env|ini|bak|old|backup|sql|pem|key|cnf|tfvars|tfstate)$/i;

// Other software's admin tools and debug pages
const OTHER_SOFTWARE = /^\/(wp-|wordpress|cgi-bin|phpinfo|phpmyadmin|actuator|_profiler\/|_ignition\/)/i;

// Files that hold keys or build secrets, wherever they sit
const SECRET_NAMES = /(^|\/)(id_(rsa|dsa|ecdsa|ed25519)|kubeconfig|Dockerfile|Jenkinsfile|node_modules)(\/|$)/i;

// Strict only: data, config, source map, lockfile and archive types, and names a real route could use
const DATA_AND_CONFIG_FILES =
  /\.(json|xml|ya?ml|log|conf|config|properties|toml|py|map|lock|enc|sh|zip|tar|gz|mod|sum)$/i;
const STRICT_NAMES = /(^|\/)(credentials|vendor)(\/|$)/i;

export const DEFAULT_RULES = [DOT_SEGMENT, SCRIPT_FILES, SECRET_FILES, OTHER_SOFTWARE, SECRET_NAMES];

export const STRICT_RULES = [...DEFAULT_RULES, DATA_AND_CONFIG_FILES, STRICT_NAMES];
