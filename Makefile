VOLUMES := $(wildcard juan-*.md)
FEATURES := $(wildcard feature-*.md)
MENU := .build/navigation.html
PANDOC := pandoc --from=markdown --to=html5 --standalone --template=template.html --include-before-body=$(MENU) --lua-filter=scripts/inline-notes.lua --wrap=none

.PHONY: build test
build: docs/index.html docs/tongjian.html $(VOLUMES:%.md=docs/%.html) $(FEATURES:%.md=docs/%.html)

$(MENU): scripts/navigation.mjs catalogue.json $(VOLUMES)
	@mkdir -p .build
	node scripts/navigation.mjs > $@.tmp && mv $@.tmp $@

docs/%.html: %.md template.html scripts/inline-notes.lua $(MENU)
	$(PANDOC) $< -o $@

test: build
	node --test tests/*.test.mjs
