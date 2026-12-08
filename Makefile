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
# Pages of the Zizhi Tongjian that were published at the root before each book got its own directory.
LEGACY := tongjian juan-001 juan-002 feature-001-caide feature-001-heruzhu feature-001-jiejun \
  feature-001-jinyang feature-001-keji feature-001-lunxiang feature-001-sanjiashoufeng \
  feature-001-wuqi feature-001-zhuoze feature-001-zisi feature-002-chengwang feature-002-hujia \
  feature-002-maling feature-002-mengchang feature-002-qiwei feature-002-shenbu feature-002-suqin \
  feature-002-weisi feature-002-xin feature-002-yili
ASSETS := $(patsubst site/assets/%,$(OUT)/%,$(shell find site/assets -type f))

.PHONY: build test
build: $(OUT)/index.html $(BOOK_INDEXES) $(foreach p,$(BOOK_PAGES),$(call page,$p)) $(LEGACY:%=$(OUT)/%.html) $(ASSETS)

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

define REDIRECT
$(OUT)/$(1).html:
	@mkdir -p $(dir $$@)
	printf '%s\n' '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>页面已迁移</title><meta http-equiv="refresh" content="0; url=tongjian/$(1).html"></head><body><p>本页已移至 <a href="tongjian/$(1).html">新地址</a>。</p></body></html>' > $$@
endef
$(foreach l,$(LEGACY),$(eval $(call REDIRECT,$l)))

$(OUT)/%: site/assets/%
	@mkdir -p $(dir $@)
	cp $< $@

test: build
	node --test tests/*.test.mjs
