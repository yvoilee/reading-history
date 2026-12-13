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
# Every page in a volume's directory, the volume and its features, gets the menu that shows that volume's chapters;
# the other pages of the book get the plain menu.
isvolume = $(and $(filter 3,$(words $(subst /, ,$(1)))),$(filter $(notdir $(1:.md=)),$(notdir $(patsubst %/,%,$(dir $(1))))))
involume = $(filter 3,$(words $(subst /, ,$(1))))
BOOK_INDEXES := $(foreach b,$(sort $(foreach p,$(BOOK_PAGES),$(call book,$p))),$(OUT)/$b/index.html)
ASSETS := $(patsubst site/assets/%,$(OUT)/%,$(shell find site/assets -type f))
# The chapters of a volume are published beside its page and loaded when a reader opens them from another page.
CHAPTERS := $(foreach p,$(BOOK_PAGES),$(if $(call isvolume,$(p)),$(OUT)/$(call book,$(p))/chapters-$(notdir $(p:.md=)).js))

.PHONY: build test
build: $(OUT)/index.html $(BOOK_INDEXES) $(foreach p,$(BOOK_PAGES),$(call page,$p)) $(CHAPTERS) $(ASSETS)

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
	$(PANDOC) --include-before-body=$(BUILD)/$(call book,$(1))/menu$(if $(call involume,$(1)),-$(notdir $(patsubst %/,%,$(dir $(1))))).html $$< -o $$@
endef
$(foreach p,$(BOOK_PAGES),$(eval $(call PAGE_RULE,$p)))

define CHAPTER_RULE
$(OUT)/$(1)/chapters-$(2).js: $(BUILD)/$(1)/chapters-$(2).js $(CATALOGUE)
	@mkdir -p $(dir $$@)
	cp $$< $$@
endef
$(foreach p,$(BOOK_PAGES),$(if $(call isvolume,$(p)),$(eval $(call CHAPTER_RULE,$(call book,$(p)),$(notdir $(p:.md=))))))

$(OUT)/%: site/assets/%
	@mkdir -p $(dir $@)
	cp $< $@

test: build
	node --test tests/*.test.mjs
