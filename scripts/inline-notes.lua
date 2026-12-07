local number = 0

function Note(note)
  number = number + 1
  local button = string.format(
    '<button hidden class="note-toggle" type="button" id="fnref%d" aria-controls="note-%d" aria-expanded="true" aria-label="校注 %d">%d</button>',
    number, number, number, number
  )
  local content = pandoc.Span(pandoc.utils.blocks_to_inlines(note.content),
    pandoc.Attr('note-' .. number, {'note-text'}))
  return pandoc.Span({pandoc.RawInline('html', button), content},
    pandoc.Attr('fn' .. number, {'inline-note'}))
end
