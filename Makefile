VOLUMES := $(wildcard juan-*.md)
MENU := .build/navigation.html
PANDOC := pandoc --from=markdown --to=html5 --standalone --template=template.html --include-before-body=$(MENU) --wrap=none

.PHONY: build test
build: docs/index.html docs/tongjian.html $(VOLUMES:%.md=docs/%.html)

$(MENU): scripts/navigation.mjs catalogue.json $(VOLUMES)
	@mkdir -p .build
	node scripts/navigation.mjs > $@.tmp && mv $@.tmp $@

docs/%.html: %.md template.html $(MENU)
	$(PANDOC) $< -o $@

test: build
	node --test tests/*.test.mjs
