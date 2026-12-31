import { item, type Item } from './model'

export const clothing =
  /\b(?:t[- ]?shirts?|shirts?|tees|hoodies|sweatshirts?|dresses|clothes|clothing|apparel|jeans|jackets?|sneakers?|footwear|shoes?)\b/i

export function salesSubject(request: string) {
  // Only treat a known product, not an audience ("store for parents"), as stock.
  const storefront =
    /\b(?:online )?(?:store|shop|marketplace) for (?:my |our |some )?([^.,;!?\n]{1,90})/i.exec(request)
  if (
    storefront &&
    !/\b(?:no|without|not|don't want) (?:an? )?$/i.test(request.slice(0, storefront.index))
  ) {
    const product = storefront[1]
      .split(/\s+(?:with|online|on|via|for|in|by|that|asap|using|to|and we|and I)\b/i)[0]
      .trim()
    if (clothing.test(product) && !/\b(?:sell|selling|buyers?|customers?)\b/i.test(product))
      return product
  }
  const match = /\b(?:sell(?:ing)?|retail(?:ing)?)\s+(?:my |our |some |an? )?([^.,;!?\n]{1,90})/i.exec(
    request,
  )
  if (!match || /\b(?:no|don't|not|never|without)\s+(?:want to )?$/i.test(request.slice(0, match.index)))
    return ''
  const subject = match[1]
    .split(/\s+(?:in|to|for|through|by|with|using|online|via|on|from|at|and i|and we|but|that)\b/i)[0]
    .trim()
  return /^(?:tickets?|online|things|items|products|stuff)$/i.test(subject) ? '' : subject
}

// Keep stable IDs for answered questions. Rebuild only the applicable branches after each decision.
export function storeQuestions(items: Item[], request: string) {
  const subject = salesSubject(request)
  if (!subject) return items
  const branch: Item[] = []
  function ask(
    id: string,
    title: string,
    question: string,
    options: string[],
    multi = false,
    quote = '',
  ) {
    const existing = items.find(
      (i) =>
        i.id === id &&
        (id === 'sale-kind' ||
          (i.question === question && JSON.stringify(i.options) === JSON.stringify(options))),
    )
    const row =
      existing ||
      item(title, {
        id,
        question,
        options,
        multi,
        priority: 'Critical',
        ...(quote
          ? { quote, source: 'Request', status: 'Unclear', detail: 'The product needs clarification.' }
          : {}),
      })
    branch.push(row)
    return row.approval === 'Approved' ? row.answer : ''
  }
  const ambiguous = /^apple$/i.test(subject)
  const product = ambiguous
    ? ask(
        'sale-kind',
        'Product meaning',
        'When you say “apple”, what would you like to sell?',
        ['Fresh apples', 'Apple devices', 'Apple accessories', 'Apple-based food and drinks'],
        false,
        subject,
      )
    : subject
  const fruit = /fresh apples|\bapples\b|fruit|produce|vegetables/i.test(product)
  const devices = /apple devices|iphone|macbook|ipad/i.test(product)
  const accessories = /accessories|cases|chargers/i.test(product)
  const digital = /download|digital|e-?book|software/i.test(product)
  if (product) {
    if (fruit) {
      ask('sale-variety', 'Produce selection', 'Which produce should be available at launch?', [
        'One variety',
        'Several varieties',
        'Seasonal selection',
        'Mixed fruit boxes',
      ])
      if (!/\b(per kg|by weight|per kilo|by the box)\b/i.test(request))
        ask(
          'sale-units',
          'Pricing units',
          'How should customers choose the quantity and see prices?',
          ['Per apple', 'By weight', 'By the bag', 'By the box'].map((o) =>
            o === 'Per apple' && !/apple/i.test(product) ? 'Per item' : o,
          ),
          true,
        )
    } else if (clothing.test(product)) {
      ask(
        'sale-variants',
        'Product options',
        'Which options should shoppers choose for ' + product + '?',
        ['Size', 'Colour', 'Fit', 'Design'],
        true,
      )
    } else if (devices) {
      ask(
        'sale-models',
        'Device range',
        'Which devices will you list?',
        ['iPhone', 'iPad', 'Mac', 'Apple Watch'],
        true,
      )
      ask(
        'sale-condition',
        'Condition & warranty',
        'What condition and warranty details should the listings show?',
        [
          'New with manufacturer warranty',
          'Refurbished with seller warranty',
          'Used with condition grades',
          'Different terms per device',
        ],
        true,
      )
      ask(
        'sale-config',
        'Device options',
        'Which options change price or availability?',
        ['Model', 'Storage', 'Colour', 'Connectivity'],
        true,
      )
    } else if (accessories) {
      ask('sale-fit', 'Compatibility', 'How should customers find accessories that fit their device?', [
        'Device model filter',
        'Compatibility chart',
        'Guided finder',
        'Details on each listing',
      ])
    } else if (digital) {
      ask('sale-file', 'Digital delivery', 'How should buyers receive their purchase?', [
        'Download link',
        'Email attachment',
        'Account library',
        'Licence key',
      ])
    } else {
      ask(
        'sale-variants',
        'Product options',
        'What choices do buyers need for ' + product + '?',
        ['Size or weight', 'Colour or style', 'Bundles', 'No variants'],
        true,
      )
    }
    if (!/\b(?:pickup only|delivery only|collect only|nationwide shipping)\b/i.test(request) && !digital)
      ask(
        'sale-delivery',
        'Order fulfilment',
        'How will customers receive their orders?',
        fruit
          ? ['Local delivery', 'Farm pickup', 'Scheduled delivery slots', 'Retail collection']
          : ['Local delivery', 'National shipping', 'International shipping', 'Store pickup'],
        true,
      )
    if (!/\b(?:whatsapp only|enquir(?:y|ies) only|checkout|shopping cart)\b/i.test(request))
      ask('sale-order', 'Order process', 'How should someone place an order?', [
        'Website checkout',
        'WhatsApp only',
        'Enquiry only',
        'External checkout',
      ])
    const channel = branch.find((i) => i.id === 'sale-order')?.answer || request
    if (/whatsapp only/i.test(channel))
      ask(
        'sale-message',
        'WhatsApp order',
        'What should the prefilled WhatsApp message include?',
        ['Product and quantity', 'Selected options', 'Delivery area', 'Preferred pickup time'],
        true,
      )
    if (/external checkout/i.test(channel))
      ask('sale-platform', 'Checkout destination', 'Where should checkout take place?', [
        'Existing store',
        'Payment link',
        'Marketplace listing',
        'Provider to be selected',
      ])
    ask(
      'sale-stock',
      'Availability',
      'What should happen when an item is unavailable?',
      digital
        ? ['Always available', 'Waitlist', 'Hide the listing', 'Show unavailable']
        : ['Show sold out', 'Hide unavailable items', 'Offer a preorder', 'Notify when available'],
    )
  }
  const offline = /whatsapp only|enquir(?:y|ies) only|external checkout/i.test(
    request + ' ' + (branch.find((i) => i.id === 'sale-order')?.answer || ''),
  )
  // Drop inapplicable checkout questions so stale answers cannot leak into the brief.
  const rest = items.filter((i) => !i.id.startsWith('sale-') && !['account', 'payments'].includes(i.id))
  if (!offline && product) {
    if (!/\b(?:no (?:login|accounts?)|without (?:a )?(?:login|account)|guest checkout)\b/i.test(request))
      ask('account', 'Customer accounts', 'How should customers check out?', [
        'Guest only',
        'Optional account',
        'Account required',
      ])
    if (
      !/\b(?:(?:no|without) (?:online )?payments?|upi only|cash only|cash on delivery only)\b/i.test(
        request,
      )
    )
      ask(
        'payments',
        'Payment methods',
        'Which payment methods should be supported?',
        ['Cards', 'UPI', 'Bank transfer', 'Cash on delivery'],
        true,
      )
  }
  return [...branch, ...rest]
}
