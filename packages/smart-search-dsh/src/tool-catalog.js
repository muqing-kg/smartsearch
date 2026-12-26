// Authoritative model-facing projection of Smart Search desktop command_catalog().
export const SMART_SEARCH_COMMAND_CATALOG = Object.freeze([
  {
    "id": "search",
    "label": "Search",
    "description": "Retrieve from one suitable channel and return results with sources. Ordinary search runs one round.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "platform",
        "label": "--platform",
        "help": "",
        "flags": [
          "--platform"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "model",
        "label": "Model",
        "help": "Model to use for this call. Leave blank to use the current configuration.",
        "flags": [
          "--model"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "extra_sources",
        "label": "Result count",
        "help": "Results requested from the selected channel in this round; does not add channels.",
        "flags": [
          "--extra-sources"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 0,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "validation",
        "label": "Source requirement",
        "help": "Strict requires source evidence; ordinary search does not add follow-up or sufficiency judgments.",
        "flags": [
          "--validation"
        ],
        "kind": "choice",
        "choices": [
          "fast",
          "balanced",
          "strict"
        ],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "fallback",
        "label": "Fallback policy",
        "help": "Automatically try the next provider if one fails.",
        "flags": [
          "--fallback"
        ],
        "kind": "choice",
        "choices": [
          "auto",
          "off"
        ],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "providers",
        "label": "Provider filter",
        "help": "Limit the providers used. Leave blank to let routing decide.",
        "flags": [
          "--providers"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "auto",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "stream",
        "label": "Enable streaming requests",
        "help": "Enable streaming for OpenAI-compatible requests. Some services allow long reasoning only with streaming.",
        "flags": [
          "--stream"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "no_stream",
        "label": "Disable streaming requests",
        "help": "Disable streaming for OpenAI-compatible requests.",
        "flags": [
          "--no-stream"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "timeout",
        "label": "Timeout (seconds)",
        "help": "Total time limit for this command in seconds; overrides the global setting.",
        "flags": [
          "--timeout"
        ],
        "kind": "float",
        "choices": [],
        "required": false,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "fetch",
    "label": "Read page",
    "description": "Read a web page as clean text.",
    "fields": [
      {
        "name": "url",
        "label": "Page URL",
        "help": "Full page URL, including http:// or https://.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "timeout",
        "label": "Timeout (seconds)",
        "help": "Total time limit for this command in seconds; overrides the global setting.",
        "flags": [
          "--timeout"
        ],
        "kind": "float",
        "choices": [],
        "required": false,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "route",
    "label": "View routing",
    "description": "Previews local capabilities by default. Enabling remote decisions calls the routing service but does not search.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "validation",
        "label": "Source requirement",
        "help": "Strict requires source evidence; ordinary search does not add follow-up or sufficiency judgments.",
        "flags": [
          "--validation"
        ],
        "kind": "choice",
        "choices": [
          "fast",
          "balanced",
          "strict"
        ],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "remote",
        "label": "Allow remote routing decisions",
        "help": "Explicitly allow remote routing decisions, which may incur charges. Off by default; does not execute retrieval.",
        "flags": [
          "--remote"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "router_mode",
        "label": "Routing mode",
        "help": "Routing mode for this call only.",
        "flags": [
          "--router-mode"
        ],
        "kind": "choice",
        "choices": [
          "jev",
          "local"
        ],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "deep",
    "label": "Offline research plan",
    "description": "Generate a research plan without network calls or charges, so you can review the proposed steps first.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "budget",
        "label": "Research depth",
        "help": "Suggested depth for the offline plan; it runs no retrieval and uses no request quota.",
        "flags": [
          "--budget"
        ],
        "kind": "choice",
        "choices": [
          "quick",
          "standard",
          "deep"
        ],
        "required": false,
        "default": "standard",
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "evidence_dir",
        "label": "Research evidence directory",
        "help": "Directory for evidence collected during research.",
        "flags": [
          "--evidence-dir"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "research",
    "label": "Live research",
    "description": "Run live research: split the question, find sources, read pages, check evidence, and produce an answer. Takes longer.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "budget",
        "label": "Research depth",
        "help": "Research budget ceiling; stops early when the goal is reached.",
        "flags": [
          "--budget"
        ],
        "kind": "choice",
        "choices": [
          "quick",
          "standard",
          "deep"
        ],
        "required": false,
        "default": "deep",
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "timeout",
        "label": "Timeout (seconds)",
        "help": "Total time budget for this research call in seconds; overrides the research depth time limit.",
        "flags": [
          "--timeout"
        ],
        "kind": "float",
        "choices": [],
        "required": false,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "evidence_dir",
        "label": "Research evidence directory",
        "help": "Directory for evidence collected during research.",
        "flags": [
          "--evidence-dir"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "fallback",
        "label": "Fallback policy",
        "help": "auto allows failure fallback and follow-up searches; off disables both but permits necessary reading of discovered sources.",
        "flags": [
          "--fallback"
        ],
        "kind": "choice",
        "choices": [
          "auto",
          "off"
        ],
        "required": false,
        "default": "auto",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "stream",
        "label": "Enable streaming requests",
        "help": "Enable streaming for OpenAI-compatible requests. Some services allow long reasoning only with streaming.",
        "flags": [
          "--stream"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "no_stream",
        "label": "Disable streaming requests",
        "help": "Disable streaming for OpenAI-compatible requests.",
        "flags": [
          "--no-stream"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "map",
    "label": "Site map",
    "description": "List a website's structure.",
    "fields": [
      {
        "name": "url",
        "label": "Page URL",
        "help": "Full page URL, including http:// or https://.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "instructions",
        "label": "--instructions",
        "help": "",
        "flags": [
          "--instructions"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "max_depth",
        "label": "--max-depth",
        "help": "",
        "flags": [
          "--max-depth"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 1,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "max_breadth",
        "label": "--max-breadth",
        "help": "",
        "flags": [
          "--max-breadth"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 20,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "limit",
        "label": "--limit",
        "help": "",
        "flags": [
          "--limit"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 50,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "timeout",
        "label": "Timeout (seconds)",
        "help": "Total time limit for this command in seconds; overrides the global setting.",
        "flags": [
          "--timeout"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 150,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "exa-search",
    "label": "Exa search",
    "description": "Search with Exa only.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "num_results",
        "label": "Result count",
        "help": "How many results to return.",
        "flags": [
          "--num-results"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 5,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "search_type",
        "label": "--search-type",
        "help": "",
        "flags": [
          "--search-type"
        ],
        "kind": "choice",
        "choices": [
          "neural",
          "keyword",
          "auto"
        ],
        "required": false,
        "default": "neural",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "include_text",
        "label": "--include-text",
        "help": "",
        "flags": [
          "--include-text"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "include_highlights",
        "label": "--include-highlights",
        "help": "",
        "flags": [
          "--include-highlights"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "start_published_date",
        "label": "--start-published-date",
        "help": "",
        "flags": [
          "--start-published-date"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "include_domains",
        "label": "--include-domains",
        "help": "",
        "flags": [
          "--include-domains"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": true,
        "nargs": "+",
        "advanced": true
      },
      {
        "name": "exclude_domains",
        "label": "--exclude-domains",
        "help": "",
        "flags": [
          "--exclude-domains"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": true,
        "nargs": "+",
        "advanced": true
      },
      {
        "name": "category",
        "label": "--category",
        "help": "",
        "flags": [
          "--category"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "zhipu-search",
    "label": "Zhipu search",
    "description": "Search with Zhipu only.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "count",
        "label": "Result count",
        "help": "How many results to return.",
        "flags": [
          "--count"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 10,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "search_engine",
        "label": "--search-engine",
        "help": "",
        "flags": [
          "--search-engine"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "search_recency_filter",
        "label": "--search-recency-filter",
        "help": "",
        "flags": [
          "--search-recency-filter"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "noLimit",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "search_domain_filter",
        "label": "--search-domain-filter",
        "help": "",
        "flags": [
          "--search-domain-filter"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "content_size",
        "label": "--content-size",
        "help": "",
        "flags": [
          "--content-size"
        ],
        "kind": "choice",
        "choices": [
          "medium",
          "high"
        ],
        "required": false,
        "default": "medium",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "context7-docs",
    "label": "Context7 documentation",
    "description": "Read an open-source library's documentation.",
    "fields": [
      {
        "name": "library_id",
        "label": "Library ID",
        "help": "Open-source library ID. Use Context7 library lookup to find it first.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "doctor",
    "label": "Full provider diagnostics (online)",
    "description": "Probe each configured provider. Makes a real request to each provider and may incur charges.",
    "fields": [
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "exa-similar",
    "label": "Exa similar pages",
    "description": "Find pages similar to a URL with Exa.",
    "fields": [
      {
        "name": "url",
        "label": "Page URL",
        "help": "Full page URL, including http:// or https://.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "num_results",
        "label": "Result count",
        "help": "How many results to return.",
        "flags": [
          "--num-results"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 5,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "zhipu-mcp-search",
    "label": "Zhipu MCP search",
    "description": "Search using the Zhipu Coding Plan quota.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "count",
        "label": "Result count",
        "help": "How many results to return.",
        "flags": [
          "--count"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 5,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "zhipu-mcp-reader",
    "label": "Zhipu MCP page reading",
    "description": "Read web pages using the Zhipu Coding Plan quota.",
    "fields": [
      {
        "name": "url",
        "label": "Page URL",
        "help": "Full page URL, including http:// or https://.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "zhipu-mcp-search-doc",
    "label": "Zhipu repository documentation",
    "description": "Search the documentation of a code repository.",
    "fields": [
      {
        "name": "repo",
        "label": "Code repository",
        "help": "Repository in owner/name format.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "max_results",
        "label": "--max-results",
        "help": "",
        "flags": [
          "--max-results"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 5,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "zhipu-mcp-repo-structure",
    "label": "Zhipu repository structure",
    "description": "List a code repository's directory structure.",
    "fields": [
      {
        "name": "repo",
        "label": "Code repository",
        "help": "Repository in owner/name format.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "ref",
        "label": "Branch or version",
        "help": "Branch, tag, or commit. Leave blank to use the default branch.",
        "flags": [
          "--ref"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "zhipu-mcp-read-file",
    "label": "Zhipu repository file reading",
    "description": "Read a file from a code repository.",
    "fields": [
      {
        "name": "repo",
        "label": "Code repository",
        "help": "Repository in owner/name format.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "path",
        "label": "File path",
        "help": "Path to a file in the repository.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "ref",
        "label": "Branch or version",
        "help": "Branch, tag, or commit. Leave blank to use the default branch.",
        "flags": [
          "--ref"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  },
  {
    "id": "anysearch-domains",
    "label": "AnySearch domains",
    "description": "List the vertical domains supported by AnySearch. Experimental.",
    "fields": [
      {
        "name": "domain",
        "label": "domain",
        "help": "",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": "?",
        "advanced": false
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "anysearch-search",
    "label": "AnySearch search",
    "description": "Search a selected vertical domain. Experimental.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "domain",
        "label": "--domain",
        "help": "",
        "flags": [
          "--domain"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "sub_domain",
        "label": "--sub-domain",
        "help": "",
        "flags": [
          "--sub-domain"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "sub_domain_params",
        "label": "--sub-domain-params",
        "help": "JSON object sent to AnySearch as sub_domain_params.",
        "flags": [
          "--sub-domain-params"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "param",
        "label": "--param",
        "help": "Repeatable key=value entries override matching keys in the JSON above.",
        "flags": [
          "--param"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": [],
        "multiple": true,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "max_results",
        "label": "--max-results",
        "help": "",
        "flags": [
          "--max-results"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 5,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "anysearch-extract",
    "label": "AnySearch page reading",
    "description": "Read a web page with AnySearch. Experimental.",
    "fields": [
      {
        "name": "url",
        "label": "Page URL",
        "help": "Full page URL, including http:// or https://.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "max_length",
        "label": "--max-length",
        "help": "",
        "flags": [
          "--max-length"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 20000,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "anysearch-batch",
    "label": "AnySearch batch search",
    "description": "Run up to 5 AnySearch queries in parallel. Experimental.",
    "fields": [
      {
        "name": "queries",
        "label": "Queries (one per line)",
        "help": "Multiple queries, one per line.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": true,
        "nargs": "+",
        "advanced": false
      },
      {
        "name": "max_results",
        "label": "--max-results",
        "help": "",
        "flags": [
          "--max-results"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 3,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "sciverse-catalog",
    "label": "SciVerse catalog",
    "description": "List searchable fields in the Sciverse academic catalog. Experimental.",
    "fields": [
      {
        "name": "collection",
        "label": "--collection",
        "help": "Legacy selector. authors or sources immediately returns a parameter error.",
        "flags": [
          "--collection"
        ],
        "kind": "choice",
        "choices": [
          "papers",
          "authors",
          "sources"
        ],
        "required": false,
        "default": "papers",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "include_sample_values",
        "label": "--include-sample-values",
        "help": "",
        "flags": [
          "--include-sample-values"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "include_field_stats",
        "label": "--include-field-stats",
        "help": "",
        "flags": [
          "--include-field-stats"
        ],
        "kind": "bool",
        "choices": [],
        "required": false,
        "default": false,
        "multiple": false,
        "nargs": 0,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "sciverse-search",
    "label": "SciVerse search",
    "description": "Search academic papers with structured filters. Experimental; explicit selection required.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": "?",
        "advanced": false
      },
      {
        "name": "collection",
        "label": "--collection",
        "help": "Legacy selector. authors or sources immediately returns a parameter error.",
        "flags": [
          "--collection"
        ],
        "kind": "choice",
        "choices": [
          "papers",
          "authors",
          "sources"
        ],
        "required": false,
        "default": "papers",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "title_contains",
        "label": "--title-contains",
        "help": "",
        "flags": [
          "--title-contains"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "abstract_contains",
        "label": "--abstract-contains",
        "help": "",
        "flags": [
          "--abstract-contains"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "authors",
        "label": "--authors",
        "help": "Author names separated by commas.",
        "flags": [
          "--authors"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "journals",
        "label": "--journals",
        "help": "Journal or source names separated by commas.",
        "flags": [
          "--journals"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "subjects",
        "label": "--subjects",
        "help": "Subject tags separated by commas.",
        "flags": [
          "--subjects"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "year_from",
        "label": "--year-from",
        "help": "",
        "flags": [
          "--year-from"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "year_to",
        "label": "--year-to",
        "help": "",
        "flags": [
          "--year-to"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "filters_advanced",
        "label": "--filters-advanced",
        "help": "Sciverse field filters as a JSON array.",
        "flags": [
          "--filters-advanced"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "sort_advanced",
        "label": "--sort-advanced",
        "help": "Sciverse sorting rules as a JSON array.",
        "flags": [
          "--sort-advanced"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "sort_by_year",
        "label": "--sort-by-year",
        "help": "",
        "flags": [
          "--sort-by-year"
        ],
        "kind": "choice",
        "choices": [
          "desc",
          "asc",
          "none"
        ],
        "required": false,
        "default": "none",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "freshness_boost",
        "label": "--freshness-boost",
        "help": "",
        "flags": [
          "--freshness-boost"
        ],
        "kind": "choice",
        "choices": [
          "NONE",
          "MILD",
          "STRONG"
        ],
        "required": false,
        "default": "NONE",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "page",
        "label": "--page",
        "help": "",
        "flags": [
          "--page"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 1,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "page_size",
        "label": "--page-size",
        "help": "",
        "flags": [
          "--page-size"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 10,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "sciverse-semantic",
    "label": "SciVerse semantic search",
    "description": "Search academic papers by semantic similarity. Experimental; explicit selection required.",
    "fields": [
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "top_k",
        "label": "--top-k",
        "help": "",
        "flags": [
          "--top-k"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 10,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "retrieval",
        "label": "--retrieval",
        "help": "",
        "flags": [
          "--retrieval"
        ],
        "kind": "choice",
        "choices": [
          "hybrid",
          "milvus",
          "es"
        ],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "mode",
        "label": "--mode",
        "help": "Deprecated compatibility alias, equivalent to --retrieval hybrid.",
        "flags": [
          "--mode"
        ],
        "kind": "choice",
        "choices": [
          "fast",
          "balanced",
          "quality"
        ],
        "required": false,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "source_types",
        "label": "--source-types",
        "help": "Source types: web or pdf, separated by commas.",
        "flags": [
          "--source-types"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "sciverse-read",
    "label": "SciVerse document reading",
    "description": "Read document chunks by ID. Experimental.",
    "fields": [
      {
        "name": "doc_id",
        "label": "doc_id",
        "help": "",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "offset",
        "label": "--offset",
        "help": "",
        "flags": [
          "--offset"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 0,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "limit",
        "label": "--limit",
        "help": "",
        "flags": [
          "--limit"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 4096,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "sciverse-relations",
    "label": "SciVerse relations",
    "description": "Find a paper's references and citations. Experimental.",
    "fields": [
      {
        "name": "unique_id",
        "label": "unique_id",
        "help": "",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "relation",
        "label": "--relation",
        "help": "",
        "flags": [
          "--relation"
        ],
        "kind": "choice",
        "choices": [
          "CITATIONS",
          "REFERENCES",
          "RELATED_WORKS"
        ],
        "required": false,
        "default": "CITATIONS",
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "page",
        "label": "--page",
        "help": "",
        "flags": [
          "--page"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 1,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "page_size",
        "label": "--page-size",
        "help": "",
        "flags": [
          "--page-size"
        ],
        "kind": "int",
        "choices": [],
        "required": false,
        "default": 25,
        "multiple": false,
        "nargs": null,
        "advanced": true
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": true
  },
  {
    "id": "context7-library",
    "label": "Context7 library lookup",
    "description": "Find an open-source library ID by name.",
    "fields": [
      {
        "name": "name",
        "label": "Name",
        "help": "Library name to look up.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": true,
        "default": null,
        "multiple": false,
        "nargs": null,
        "advanced": false
      },
      {
        "name": "query",
        "label": "Question or search terms",
        "help": "Question or search terms.",
        "flags": [],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": "?",
        "advanced": false
      },
      {
        "name": "output",
        "label": "Output file (optional)",
        "help": "Save the rendered result to this file.",
        "flags": [
          "--output"
        ],
        "kind": "text",
        "choices": [],
        "required": false,
        "default": "",
        "multiple": false,
        "nargs": null,
        "advanced": true
      }
    ],
    "experimental": false
  }
])
