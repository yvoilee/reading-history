VOLUMES := $(wildcard juan-*.md)
PANDOC := pandoc --from=markdown --to=html5 --standalone --template=template.html --wrap=none

.PHONY: build test
build: docs/index.html $(VOLUMES:%.md=docs/%.html)

docs/index.html: index.md template.html
	$(PANDOC) $< -o $@

docs/%.html: %.md template.html
	$(PANDOC) -V volume=true $< -o $@

test: build
	node --test tests/*.test.mjs
