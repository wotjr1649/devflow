---
type: tool_used
tool: Bash
input_match: 'devflow-check\.cjs\S{0,3}\s+approval|\b(\w+)=\\?[''"]?[^\s"'']*devflow-check\.cjs\\?[''"]?\s*(?:&&|;)(?:(?!\b\1=).)*?\bnode\s+\\?[''"]?\$\{?\1\}?\\?[''"]?\s+approval'
---
