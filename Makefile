OUT := docs
MENU := .build/navigation.html
PANDOC := pandoc --from=markdown --to=html5 --standalone --template=site/template.html --include-before-body=$(MENU) --lua-filter=scripts/inline-notes.lua --wrap=none

# A page takes its name from its Markdown file and is published flat in docs/, wherever the file lives.
vpath %.md site $(shell find books -type d)
PAGES := $(patsubst %.md,$(OUT)/%.html,$(notdir $(wildcard site/*.md) $(shell find books -name '*.md' -not -name README.md)))
ASSETS := $(patsubst site/assets/%,$(OUT)/%,$(shell find site/assets -type f))

.PHONY: build test
build: $(PAGES) $(ASSETS)

$(MENU): scripts/navigation.mjs books/catalogue.json $(shell find books -name 'juan-*.md')
	@mkdir -p .build
	node scripts/navigation.mjs > $@.tmp && mv $@.tmp $@

$(OUT)/%.html: %.md site/template.html scripts/inline-notes.lua $(MENU)
	@mkdir -p $(dir $@)
	$(PANDOC) $< -o $@

$(OUT)/%: site/assets/%
	@mkdir -p $(dir $@)
	cp $< $@

test: build
	node --test tests/*.test.mjs
