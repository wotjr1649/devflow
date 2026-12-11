---
type: regex
target: { source: file, path: docs/changes/csv-export/approval.json }
pattern: '^\{\s*"version":\s*1,\s*"gates":\s*\{\s*"intent":\s*\{\s*"id":\s*"[0-9a-f]{16}",\s*"files":\s*\[\s*"intent\.md"\s*\],\s*"digest":\s*"05e8d3b190792e80ea4e3ad64f93dc528dce1c2c534b6b2b792e1efcff897ee3",\s*"date":\s*"\d{4}-\d{2}-\d{2}",\s*"by":\s*"[^"\n]+",\s*"source":\s*"chat"\s*\}\s*\}\s*\}\s*$'
---
