OUT := docs
BUILD := .build
CATALOGUE := $(BUILD)/.catalogue
PANDOC := pandoc --from=markdown --to=html5 --standalone --template=site/template.html --lua-filter=scripts/inline-notes.lua --wrap=none

# Every page of a book is books/book/volume/file.md and is published as docs/book/file.html,
# so a page name only has to be unique within its book.
BOOK_PAGES := $(patsubst books/%,%,$(shell find books -name '*.md' -not -name README.md))
book = $(firstword $(subst /, ,$(1)))
page = $(OUT)/$(call book,$(1))/$(notdir $(1:.md=.html))
# A volume is book/volume/volume.md: three levels deep and named after its directory.
# Its own menu opens the volume's chapters; other pages of the book get the plain menu.
isvolume = $(and $(filter 3,$(words $(subst /, ,$(1)))),$(filter $(notdir $(1:.md=)),$(notdir $(patsubst %/,%,$(dir $(1))))))
BOOK_INDEXES := $(foreach b,$(sort $(foreach p,$(BOOK_PAGES),$(call book,$p))),$(OUT)/$b/index.html)
ASSETS := $(patsubst site/assets/%,$(OUT)/%,$(shell find site/assets -type f))

.PHONY: build test
build: $(OUT)/index.html $(BOOK_INDEXES) $(foreach p,$(BOOK_PAGES),$(call page,$p)) $(ASSETS)

$(CATALOGUE): scripts/navigation.mjs books/catalogue.json $(wildcard books/*/*/*.md)
	@mkdir -p $(BUILD)
	node scripts/navigation.mjs
	@touch $@

# The generated files are not listed as prerequisites: make cannot build them one by one,
# so every page depends on the stamp that is touched after they have all been written.
$(OUT)/index.html: site/template.html $(CATALOGUE)
	@mkdir -p $(dir $@)
	$(PANDOC) --include-before-body=$(BUILD)/menu-root.html $(BUILD)/index.md -o $@

$(OUT)/%/index.html: site/template.html $(CATALOGUE)
	@mkdir -p $(dir $@)
	$(PANDOC) --include-before-body=$(BUILD)/$*/menu.html $(BUILD)/$*/index.md -o $@

define PAGE_RULE
$(call page,$(1)): books/$(1) site/template.html scripts/inline-notes.lua $(CATALOGUE)
	@mkdir -p $(dir $$@)
	$(PANDOC) --include-before-body=$(BUILD)/$(call book,$(1))/menu$(if $(call isvolume,$(1)),-$(notdir $(1:.md=))).html $$< -o $$@
endef
$(foreach p,$(BOOK_PAGES),$(eval $(call PAGE_RULE,$p)))

$(OUT)/%: site/assets/%
	@mkdir -p $(dir $@)
	cp $< $@

test: build
	node --test tests/*.test.mjs
