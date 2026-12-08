"use client"

import { useEffect, useRef, useState } from "react"
import {
  ArrowRight,
  Banknote,
  Check,
  Clock3,
  CreditCard,
  CupSoda,
  Minus,
  Plus,
  Ruler,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Field, FieldLabel } from "@workspace/ui/components/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@workspace/ui/components/input-group"
import { Textarea } from "@workspace/ui/components/textarea"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { cn } from "@workspace/ui/lib/utils"
import styles from "./pos.module.css"

type Category = "Beverages" | "Burgers" | "Desserts"
type CategoryFilter = Category | "All"
type ProductSize = { name: string; price: number }
type Product = {
  id: string
  name: string
  price: number
  category: Category
  sizes?: ProductSize[]
}
type FulfillmentSlot = { value: string; timeLabel: string; dateLabel: string }
type SavedCustomer = { id: string; name: string; phone: string; address: string }

const savedCustomersStorageKey = "pos-saved-customers"

function getPhoneDigits(value: string) {
  return value.replace(/\D/g, "")
}

function isSavedCustomer(value: unknown): value is SavedCustomer {
  if (typeof value !== "object" || value === null) return false
  const customer = value as Record<string, unknown>
  return typeof customer.id === "string"
    && typeof customer.name === "string"
    && typeof customer.phone === "string"
    && typeof customer.address === "string"
}

function getFulfillmentSlots(now: Date): FulfillmentSlot[] {
  const firstSlot = new Date(now.getTime() + 60 * 60 * 1000)
  firstSlot.setMinutes(0, 0, 0)
  if (firstSlot.getTime() < now.getTime() + 60 * 60 * 1000) firstSlot.setHours(firstSlot.getHours() + 1)

  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString()
  const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" })
  const weekdayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "short" })

  return Array.from({ length: 8 }, (_, index) => {
    const slot = new Date(firstSlot)
    slot.setHours(firstSlot.getHours() + index)
    const dateLabel = slot.toDateString() === now.toDateString()
      ? "Today"
      : slot.toDateString() === tomorrow
        ? "Tomorrow"
        : weekdayFormatter.format(slot)

    return {
      value: slot.toISOString(),
      timeLabel: timeFormatter.format(slot),
      dateLabel,
    }
  })
}

const categories: CategoryFilter[] = ["All", "Beverages", "Burgers", "Desserts"]
const products: Product[] = [
  { id: "red-wine", name: "Red Wine", price: 7.5, category: "Beverages" },
  { id: "sake-shot", name: "Sake Shot", price: 5, category: "Beverages" },
  { id: "green-tea", name: "Green Tea", price: 2.2, category: "Beverages", sizes: [
    { name: "Small / 12 oz", price: 2.2 }, { name: "Medium / 16 oz", price: 2.75 }, { name: "Large / 20 oz", price: 3.25 },
  ] },
  { id: "hot-coffee", name: "Hot Coffee", price: 2.5, category: "Beverages", sizes: [
    { name: "Small / 8 oz", price: 2.5 }, { name: "Medium / 12 oz", price: 3 }, { name: "Large / 16 oz", price: 3.5 },
  ] },
  { id: "cola", name: "Cola", price: 2, category: "Beverages" },
  { id: "water-bottle", name: "Water Bottle", price: 1, category: "Beverages" },
  { id: "juice-box", name: "Juice Box", price: 1.8, category: "Beverages" },
  { id: "bubble-tea", name: "Bubble Tea", price: 5.5, category: "Beverages", sizes: [
    { name: "Regular / 16 oz", price: 5.5 }, { name: "Large / 22 oz", price: 6.5 },
  ] },
  { id: "beer-mug", name: "Beer Mug", price: 4, category: "Beverages" },
  { id: "cocktail", name: "Cocktail", price: 8.5, category: "Beverages" },
  { id: "espresso", name: "Espresso", price: 2.75, category: "Beverages" },
  { id: "lemonade", name: "Fresh Lemonade", price: 3.25, category: "Beverages", sizes: [
    { name: "Small / 12 oz", price: 3.25 }, { name: "Medium / 16 oz", price: 3.75 }, { name: "Large / 20 oz", price: 4.25 },
  ] },
  { id: "classic-burger", name: "Classic Burger", price: 12, category: "Burgers" },
  { id: "cheeseburger", name: "Cheeseburger", price: 13.5, category: "Burgers" },
  { id: "cheesecake", name: "Cheesecake", price: 6, category: "Desserts" },
  { id: "chocolate-cake", name: "Chocolate Cake", price: 6.5, category: "Desserts" },
]

export default function PointOfSalePage() {
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("All")
  const [query, setQuery] = useState("")
  const [searchOpen, setSearchOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [quantities, setQuantities] = useState<Record<string, number>>({ "red-wine::Regular": 1 })
  const [sizePickerProduct, setSizePickerProduct] = useState<Product | null>(null)
  const [note, setNote] = useState("")
  const [orderSent, setOrderSent] = useState(false)
  const [mobileCartOpen, setMobileCartOpen] = useState(false)
  const [orderDialogOpen, setOrderDialogOpen] = useState(false)
  const [fulfillmentSlots, setFulfillmentSlots] = useState<FulfillmentSlot[]>([])
  const [fulfillmentType, setFulfillmentType] = useState<"pickup" | "delivery">("pickup")
  const [fulfillmentTime, setFulfillmentTime] = useState("now")
  const [paymentTiming, setPaymentTiming] = useState<"now" | "on-fulfillment">("now")
  const [orderDialogStep, setOrderDialogStep] = useState<1 | 2>(1)
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerAddress, setCustomerAddress] = useState("")
  const [savedCustomers, setSavedCustomers] = useState<SavedCustomer[]>([])
  const [savedCustomersLoaded, setSavedCustomersLoaded] = useState(false)
  const [selectedCustomerId, setSelectedCustomerId] = useState("")

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(savedCustomersStorageKey)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (Array.isArray(parsed)) setSavedCustomers(parsed.filter(isSavedCustomer))
      }
    } catch {
      setSavedCustomers([])
    }
    setSavedCustomersLoaded(true)
  }, [])

  useEffect(() => {
    if (!sizePickerProduct && !mobileCartOpen && !orderDialogOpen) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSizePickerProduct(null)
        setMobileCartOpen(false)
        setOrderDialogOpen(false)
      }
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [mobileCartOpen, orderDialogOpen, sizePickerProduct])

  const visibleProducts = products.filter((product) => {
    const inCategory = activeCategory === "All" || product.category === activeCategory
    return inCategory && product.name.toLowerCase().includes(query.trim().toLowerCase())
  })
  const orderItems = products.flatMap((product) => {
    const sizes = product.sizes ?? [{ name: "Regular", price: product.price }]
    return sizes
      .map((size) => {
        const key = product.id + "::" + size.name
        return { product, size, key, quantity: quantities[key] ?? 0 }
      })
      .filter((item) => item.quantity > 0)
  })
  const itemCount = orderItems.reduce((count, item) => count + item.quantity, 0)
  const total = orderItems.reduce((sum, item) => sum + item.size.price * item.quantity, 0)
  const needsCustomerInfo = fulfillmentType === "delivery" || fulfillmentTime !== "now"
  const selectedTimeSlot = fulfillmentSlots.find((slot) => slot.value === fulfillmentTime)
  const fulfillmentTimeLabel = fulfillmentTime === "now"
    ? "Now"
    : selectedTimeSlot
      ? selectedTimeSlot.timeLabel + " · " + selectedTimeSlot.dateLabel
      : "Scheduled"
  const customerPhoneDigits = getPhoneDigits(customerPhone)
  const matchingCustomers = savedCustomers.filter((customer) =>
    customerPhoneDigits.length > 0 && getPhoneDigits(customer.phone).includes(customerPhoneDigits),
  )
  const isNewCustomerPhone = savedCustomersLoaded && customerPhoneDigits.length >= 7 && matchingCustomers.length === 0
  const canSendCustomerOrder = Boolean(selectedCustomerId) || (
    isNewCustomerPhone
    && customerName.trim().length > 0
    && (fulfillmentType !== "delivery" || customerAddress.trim().length > 0)
  )

  function changeQuantity(key: string, amount: number) {
    setOrderSent(false)
    setQuantities((current) => {
      const nextQuantity = Math.max(0, (current[key] ?? 0) + amount)
      const next = { ...current }
      if (nextQuantity === 0) delete next[key]
      else next[key] = nextQuantity
      return next
    })
  }

  function addProduct(product: Product) {
    if (product.sizes) {
      setSizePickerProduct(product)
      return
    }
    changeQuantity(product.id + "::Regular", 1)
  }

  function addProductSize(product: Product, size: ProductSize) {
    changeQuantity(product.id + "::" + size.name, 1)
    setSizePickerProduct(null)
  }

  function clearOrder() {
    setQuantities({})
    setNote("")
    setOrderSent(false)
  }

  function closeSearch() {
    setSearchOpen(false)
    setQuery("")
  }

  function openOrderDialog() {
    setFulfillmentSlots(getFulfillmentSlots(new Date()))
    setFulfillmentType("pickup")
    setFulfillmentTime("now")
    setPaymentTiming("now")
    setOrderDialogStep(1)
    setCustomerName("")
    setCustomerPhone("")
    setCustomerAddress("")
    setSelectedCustomerId("")
    setOrderDialogOpen(true)
  }

  function closeOrderDialog() {
    setOrderDialogOpen(false)
    setOrderDialogStep(1)
  }

  function continueToCustomerInfo() {
    setOrderDialogStep(2)
  }

  function selectSavedCustomer(customer: SavedCustomer) {
    setSelectedCustomerId(customer.id)
    setCustomerName(customer.name)
    setCustomerPhone(customer.phone)
    setCustomerAddress(customer.address)
  }

  function updateCustomerPhone(value: string) {
    const phoneDigits = getPhoneDigits(value)
    const savedCustomer = savedCustomers.find((customer) =>
      phoneDigits.length > 0 && getPhoneDigits(customer.phone) === phoneDigits,
    )
    setCustomerPhone(value)
    if (savedCustomer) {
      selectSavedCustomer(savedCustomer)
    } else {
      setSelectedCustomerId("")
      setCustomerName("")
      setCustomerAddress("")
    }
  }

  function sendOrder() {
    if (orderDialogStep === 2 && isNewCustomerPhone && customerName.trim()) {
      const normalizedPhone = getPhoneDigits(customerPhone)
      const existingCustomer = savedCustomers.find((customer) => getPhoneDigits(customer.phone) === normalizedPhone)
      if (!existingCustomer) {
        const savedCustomer: SavedCustomer = {
          id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
          name: customerName.trim(),
          phone: customerPhone.trim(),
          address: customerAddress.trim(),
        }
        const nextCustomers = [
          savedCustomer,
          ...savedCustomers.filter((customer) =>
            customer.id !== savedCustomer.id && getPhoneDigits(customer.phone) !== normalizedPhone,
          ),
        ]
        setSavedCustomers(nextCustomers)
        try {
          window.localStorage.setItem(savedCustomersStorageKey, JSON.stringify(nextCustomers))
        } catch {
          // The order can still be sent when browser storage is unavailable.
        }
      }
    }
    setOrderDialogOpen(false)
    setOrderSent(true)
    setMobileCartOpen(false)
  }

  return (
    <main className={styles.posShell}>
      <header className={styles.topBar}>
        <Button variant="outline" size="sm" className={styles.accountButton}>Account</Button>
        <div className={styles.brand}>
          <h1>Point of sale</h1>
          <span className={styles.brandMark} aria-label="Veesell">V</span>
        </div>
      </header>

      <nav className={styles.toolbar} aria-label="Product filters">
        <div className={styles.filterControls}>
          <ToggleGroup
            variant="outline"
            value={[activeCategory]}
            onValueChange={(values) => {
              const nextCategory = values[0]
              if (nextCategory) setActiveCategory(nextCategory as CategoryFilter)
            }}
            className={styles.categoryGroup}
            aria-label="Filter products by category"
          >
            {categories.map((category) => (
              <ToggleGroupItem className={styles.categoryButton} key={category} value={category}>
                {category}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          {searchOpen ? (
            <Field className={cn(styles.searchField, styles.searchFieldOpen)} orientation="horizontal">
              <FieldLabel className={styles.srOnly} htmlFor="pos-product-search">Search products</FieldLabel>
              <InputGroup className={styles.searchGroup}>
                <InputGroupAddon align="inline-start"><Search aria-hidden="true" /></InputGroupAddon>
                <InputGroupInput
                  ref={searchInputRef}
                  id="pos-product-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search products"
                  autoComplete="off"
                />
                <InputGroupAddon align="inline-end">
                  <InputGroupButton aria-label="Close search" onClick={closeSearch}>
                    <X data-icon="inline-start" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </Field>
          ) : (
            <Button
              variant="outline"
              size="icon-lg"
              className={styles.searchTrigger}
              type="button"
              aria-label="Search products"
              aria-expanded={false}
              onClick={() => setSearchOpen(true)}
            >
              <Search data-icon="inline-start" aria-hidden="true" />
            </Button>
          )}
        </div>
      </nav>

      <div className={styles.workspace}>
        <aside
          id="mobile-order-panel"
          className={cn(styles.orderPanel, styles.mobileCartPanel, mobileCartOpen && styles.mobileCartOpen)}
          aria-label="Current order"
        >
          <div className={styles.orderHeading}>
            <h2>Order</h2>
            <div className={styles.orderTools}>
              <span className={styles.itemCount}>{itemCount} {itemCount === 1 ? "item" : "items"}</span>
              <Button
                variant="destructive"
                size="icon"
                className={styles.clearButton}
                type="button"
                onClick={clearOrder}
                aria-label="Clear cart"
                title="Clear cart"
                disabled={itemCount === 0}
              >
                <Trash2 data-icon="inline-start" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className={styles.mobileCartClose}
                type="button"
                onClick={() => setMobileCartOpen(false)}
                aria-label="Close cart"
              >
                <X data-icon="inline-start" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className={styles.orderTableHeader}><span>Product</span><span>Amount</span></div>
          <div className={styles.orderItems}>
            {orderItems.length === 0 ? (
              <p className={styles.emptyOrder}>Your cart is empty. Add a product to get started.</p>
            ) : (
              orderItems.map((item) => (
                <div className={styles.orderItem} key={item.key}>
                  <div className={styles.itemDetails}>
                    <strong>{item.product.name}</strong>
                    <span className={styles.itemMeta}>
                      {item.product.sizes && (
                        <span className={styles.selectedSize}>
                          <Ruler aria-hidden="true" />
                          {item.size.name.split(" / ")[0]}
                        </span>
                      )}
                      <span>each {"$"}{item.size.price.toFixed(2)}</span>
                    </span>
                  </div>
                  <div className={styles.itemActions}>
                    <strong className={styles.itemPrice}>{"$"}{(item.size.price * item.quantity).toFixed(2)}</strong>
                    <div className={styles.quantityControls}>
                      <Button
                        variant="outline"
                        size="icon"
                        className={styles.quantityButton}
                        type="button"
                        aria-label={"Add one " + item.product.name + ", " + item.size.name}
                        onClick={() => changeQuantity(item.key, 1)}
                      >
                        <Plus data-icon="inline-start" aria-hidden="true" />
                      </Button>
                      <span>{item.quantity}</span>
                      <Button
                        variant="destructive"
                        size="icon"
                        className={styles.quantityButton}
                        type="button"
                        aria-label={"Remove one " + item.product.name + ", " + item.size.name}
                        onClick={() => changeQuantity(item.key, -1)}
                      >
                        <Minus data-icon="inline-start" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <Field className={styles.noteBox}>
            <FieldLabel className={styles.noteLabel} htmlFor="pos-order-note">Order note</FieldLabel>
            <Textarea
              id="pos-order-note"
              className={styles.noteInput}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Add a note for this order"
              rows={2}
            />
          </Field>

          <div className={styles.orderFooter}>
            <div className={styles.totalRow}><strong>Total</strong><strong>{"$"}{total.toFixed(2)}</strong></div>
            <Button className={styles.sendButton} type="button" onClick={openOrderDialog} disabled={itemCount === 0}>
              {orderSent ? "Order sent" : "Send order"}
            </Button>
          </div>
        </aside>

        <section className={styles.catalog} aria-label="Product catalog">
          <div className={styles.catalogHeader}>
            <div>
              <h2>Catalog</h2>
              <p>Choose a product to add it to this order.</p>
            </div>
            <span className={styles.productCount}>{visibleProducts.length} {visibleProducts.length === 1 ? "product" : "products"}</span>
          </div>

          {visibleProducts.length === 0 ? (
            <div className={styles.noResults}>
              <p>No products found.</p>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => {
                  setActiveCategory("All")
                  closeSearch()
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div className={styles.productGrid}>
              {visibleProducts.map((product) => (
                <Button
                  className={styles.productCard}
                  key={product.id}
                  variant="outline"
                  type="button"
                  onClick={() => addProduct(product)}
                  aria-label={product.sizes ? "Choose a size for " + product.name : "Add " + product.name + " to order"}
                >
                  <span className={styles.productImage}><CupSoda aria-hidden="true" /></span>
                  {product.sizes && (
                    <span className={styles.sizeIndicator}>
                      <Ruler aria-hidden="true" />
                      {product.sizes.length} sizes
                    </span>
                  )}
                  <strong>{product.name}</strong>
                  <span className={styles.productPrice}>{product.sizes ? "From " : ""}{"$"}{product.price.toFixed(2)}</span>
                </Button>
              ))}
            </div>
          )}
        </section>
      </div>

      {mobileCartOpen && (
        <button className={styles.mobileCartBackdrop} type="button" onClick={() => setMobileCartOpen(false)} aria-label="Close cart" tabIndex={-1} />
      )}

      <div className={styles.mobileCartDock}>
        <Button
          className={styles.mobileCartButton}
          type="button"
          onClick={() => setMobileCartOpen((open) => !open)}
          aria-expanded={mobileCartOpen}
          aria-controls="mobile-order-panel"
        >
          <span className={styles.mobileCartLabel}>
            <strong><ShoppingCart aria-hidden="true" />Cart</strong>
            <span>{itemCount} {itemCount === 1 ? "item" : "items"}</span>
          </span>
          <span className={styles.mobileCartTotal}>
            <span>Total</span>
            <strong>{"$"}{total.toFixed(2)}</strong>
          </span>
          <span className={styles.mobileCartAction}>{mobileCartOpen ? "Close" : "View cart"}</span>
        </Button>
      </div>

      {sizePickerProduct && (
        <div
          className={styles.modalBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) setSizePickerProduct(null)
          }}
        >
          <section
            className={styles.sizeDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="size-dialog-title"
            aria-describedby="size-dialog-description"
          >
            <div className={styles.dialogTopline}>
              <span className={styles.dialogEyebrow}><Ruler aria-hidden="true" />SIZE OPTIONS</span>
              <Button variant="outline" size="icon" type="button" onClick={() => setSizePickerProduct(null)} aria-label="Close size options">
                <X data-icon="inline-start" aria-hidden="true" />
              </Button>
            </div>
            <div className={styles.dialogIntro}>
              <span className={styles.dialogProductImage}><CupSoda aria-hidden="true" /></span>
              <div>
                <h2 id="size-dialog-title">Choose a size</h2>
                <p id="size-dialog-description">{sizePickerProduct.name} - select an option to add it to the order.</p>
              </div>
            </div>
            <div className={styles.sizeOptions}>
              {sizePickerProduct.sizes?.map((size, index) => (
                <Button
                  className={styles.sizeOption}
                  key={size.name}
                  variant="outline"
                  type="button"
                  autoFocus={index === 0}
                  onClick={() => addProductSize(sizePickerProduct, size)}
                >
                  <span className={styles.sizeOptionNumber}>{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles.sizeOptionName}>{size.name}</span>
                  <strong>{"$"}{size.price.toFixed(2)}</strong>
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Button>
              ))}
            </div>
            <p className={styles.dialogFootnote}>Tap a size to add it instantly.</p>
          </section>
        </div>
      )}

      {orderDialogOpen && (
        <div
          className={styles.modalBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeOrderDialog()
          }}
        >
          <section
            className={styles.orderDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-dialog-title"
            aria-describedby="order-dialog-description"
          >
            <div className={styles.dialogTopline}>
              <span className={styles.dialogEyebrow}>
                {orderDialogStep === 1 ? <ShoppingCart aria-hidden="true" /> : <Check aria-hidden="true" />}
                STEP {String(orderDialogStep).padStart(2, "0")} OF {needsCustomerInfo ? "02" : "01"}
              </span>
              <Button variant="outline" size="icon" type="button" onClick={closeOrderDialog} aria-label="Close order options">
                <X data-icon="inline-start" aria-hidden="true" />
              </Button>
            </div>

            <div className={styles.orderDialogHeader}>
              <div>
                <h2 id="order-dialog-title">{orderDialogStep === 1 ? "Choose order options" : "Customer information"}</h2>
                <p id="order-dialog-description">
                  {orderDialogStep === 1
                    ? "Choose how and when the customer will receive it."
                    : "Add contact details for this delivery or scheduled order."}
                </p>
              </div>
              <div className={styles.orderAmount}>
                <span>{itemCount} {itemCount === 1 ? "item" : "items"}</span>
                <strong>${total.toFixed(2)}</strong>
              </div>
            </div>

            {orderDialogStep === 1 ? (
              <>
              <section className={styles.orderOptionGroup} aria-labelledby="fulfillment-heading">
              <div className={styles.orderGroupHeading}>
                <span>01</span>
                <h3 id="fulfillment-heading">Fulfillment option</h3>
              </div>
              <div className={styles.choiceGrid} role="group" aria-label="Fulfillment option">
                <Button
                  variant="outline"
                  className={cn(styles.choiceCard, fulfillmentType === "pickup" && styles.choiceSelected)}
                  type="button"
                  aria-pressed={fulfillmentType === "pickup"}
                  onClick={() => setFulfillmentType("pickup")}
                >
                  <span className={styles.choiceIcon}><Store aria-hidden="true" /></span>
                  <span className={styles.choiceCopy}><strong>Pick Up</strong><small>Customer collects in store</small></span>
                  <Check className={styles.choiceCheck} aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  className={cn(styles.choiceCard, fulfillmentType === "delivery" && styles.choiceSelected)}
                  type="button"
                  aria-pressed={fulfillmentType === "delivery"}
                  onClick={() => setFulfillmentType("delivery")}
                >
                  <span className={styles.choiceIcon}><Truck aria-hidden="true" /></span>
                  <span className={styles.choiceCopy}><strong>Delivery</strong><small>Send to the customer</small></span>
                  <Check className={styles.choiceCheck} aria-hidden="true" />
                </Button>
              </div>
              </section>

              <section className={styles.orderOptionGroup} aria-labelledby="time-heading">
              <div className={styles.orderGroupHeading}>
                <span>02</span>
                <h3 id="time-heading">Fulfillment time</h3>
              </div>
              <div className={styles.timeOptions} role="group" aria-label="Fulfillment time">
                <Button
                  variant="outline"
                  className={cn(styles.choiceCard, styles.nowOption, fulfillmentTime === "now" && styles.choiceSelected)}
                  type="button"
                  aria-pressed={fulfillmentTime === "now"}
                  onClick={() => setFulfillmentTime("now")}
                >
                  <span className={styles.choiceIcon}><Clock3 aria-hidden="true" /></span>
                  <span className={styles.choiceCopy}><strong>NOW</strong><small>As soon as possible</small></span>
                  <Check className={styles.choiceCheck} aria-hidden="true" />
                </Button>
                <div className={styles.timeSlotGrid}>
                  {fulfillmentSlots.map((slot) => (
                    <Button
                      key={slot.value}
                      variant="outline"
                      className={cn(styles.timeSlot, fulfillmentTime === slot.value && styles.choiceSelected)}
                      type="button"
                      aria-pressed={fulfillmentTime === slot.value}
                      onClick={() => setFulfillmentTime(slot.value)}
                    >
                      <strong>{slot.timeLabel}</strong>
                      <small>{slot.dateLabel}</small>
                    </Button>
                  ))}
                </div>
              </div>
              </section>

              <section className={styles.orderOptionGroup} aria-labelledby="payment-heading">
              <div className={styles.orderGroupHeading}>
                <span>03</span>
                <h3 id="payment-heading">Payment</h3>
              </div>
              <div className={styles.choiceGrid} role="group" aria-label="Payment timing">
                <Button
                  variant="outline"
                  className={cn(styles.choiceCard, styles.paymentCard, paymentTiming === "now" && styles.choiceSelected)}
                  type="button"
                  aria-pressed={paymentTiming === "now"}
                  onClick={() => setPaymentTiming("now")}
                >
                  <span className={styles.choiceIcon}><CreditCard aria-hidden="true" /></span>
                  <span className={styles.choiceCopy}><strong>Pay now</strong><small>Take payment before sending</small></span>
                  <Check className={styles.choiceCheck} aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  className={cn(styles.choiceCard, styles.paymentCard, paymentTiming === "on-fulfillment" && styles.choiceSelected)}
                  type="button"
                  aria-pressed={paymentTiming === "on-fulfillment"}
                  onClick={() => setPaymentTiming("on-fulfillment")}
                >
                  <span className={styles.choiceIcon}><Banknote aria-hidden="true" /></span>
                  <span className={styles.choiceCopy}><strong>On fulfillment</strong><small>Collect when order is received</small></span>
                  <Check className={styles.choiceCheck} aria-hidden="true" />
                </Button>
              </div>
              </section>

              <div className={styles.orderDialogActions}>
                <Button variant="ghost" type="button" onClick={closeOrderDialog}>Cancel</Button>
                <Button
                  className={styles.confirmOrderButton}
                  type="button"
                  onClick={() => needsCustomerInfo ? continueToCustomerInfo() : sendOrder()}
                >
                  {needsCustomerInfo ? "Continue" : "Send order"}
                  {!needsCustomerInfo && <><span>·</span> ${total.toFixed(2)}</>}
                  {needsCustomerInfo && <ArrowRight data-icon="inline-end" aria-hidden="true" />}
                </Button>
              </div>
              </>
            ) : (
              <>
                <div className={styles.customerOrderSummary} aria-label="Order summary">
                  <span><small>Fulfillment</small><strong>{fulfillmentType === "pickup" ? "Pick Up" : "Delivery"}</strong></span>
                  <span><small>When</small><strong>{fulfillmentTimeLabel}</strong></span>
                  <span><small>Payment</small><strong>{paymentTiming === "now" ? "Pay now" : "On fulfillment"}</strong></span>
                </div>
                <form
                  className={styles.customerForm}
                  onSubmit={(event) => {
                    event.preventDefault()
                    sendOrder()
                  }}
                >
                  <div className={styles.customerField}>
                    <label htmlFor="customer-phone">Phone number</label>
                    <input
                      id="customer-phone"
                      className={styles.customerInput}
                      type="tel"
                      name="tel"
                      autoComplete="tel"
                      placeholder="Enter a phone number to find a customer"
                      value={customerPhone}
                      onChange={(event) => updateCustomerPhone(event.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                  <p className={styles.customerHint}>
                    {customerPhoneDigits.length === 0
                      ? "Enter a phone number to find a saved customer or add a new one."
                      : !savedCustomersLoaded
                        ? "Checking saved customers…"
                        : matchingCustomers.length > 0
                          ? "Choose a matching customer or keep typing."
                          : isNewCustomerPhone
                            ? "No saved customer found. Add their details to save this number."
                            : "No match yet. Keep entering the phone number."}
                  </p>
                  {matchingCustomers.length > 0 && !selectedCustomerId && (
                    <section className={styles.customerResults} aria-label="Matching saved customers">
                      {matchingCustomers.map((customer) => (
                        <button
                          className={styles.customerOption}
                          key={customer.id}
                          type="button"
                          onClick={() => selectSavedCustomer(customer)}
                        >
                          <span className={styles.customerOptionIdentity}>
                            <strong>{customer.name}</strong>
                            <small>{customer.phone}</small>
                          </span>
                          <span className={styles.customerOptionAddress}>{customer.address || "No address saved"}</span>
                        </button>
                      ))}
                    </section>
                  )}
                  {selectedCustomerId && (
                    <section className={styles.selectedCustomer} aria-label="Selected saved customer">
                      <span className={styles.customerCheck}><Check aria-hidden="true" /></span>
                      <span className={styles.selectedCustomerCopy}>
                        <strong>{customerName}</strong>
                        <small>{customerPhone}</small>
                        {customerAddress && <small>{customerAddress}</small>}
                      </span>
                      <span className={styles.savedBadge}>Saved</span>
                    </section>
                  )}
                  {isNewCustomerPhone && (
                    <section className={styles.newCustomerFields} aria-label="New customer details">
                      <div className={styles.newCustomerHeading}>
                        <span className={styles.newCustomerIcon}><Plus aria-hidden="true" /></span>
                        <span><strong>New customer</strong><small>Save their details for next time.</small></span>
                      </div>
                      <div className={styles.customerField}>
                        <label htmlFor="customer-name">Customer name</label>
                        <input
                          id="customer-name"
                          className={styles.customerInput}
                          type="text"
                          name="name"
                          autoComplete="name"
                          placeholder="Full name"
                          value={customerName}
                          onChange={(event) => setCustomerName(event.target.value)}
                          required
                        />
                      </div>
                      <div className={styles.customerField}>
                        <label htmlFor="customer-address">
                          Address {fulfillmentType === "delivery" ? <span>· required</span> : <span>· optional</span>}
                        </label>
                        <input
                          id="customer-address"
                          className={styles.customerInput}
                          type="text"
                          name="street-address"
                          autoComplete="street-address"
                          placeholder={fulfillmentType === "delivery" ? "Street, unit, city" : "Street, unit, city"}
                          value={customerAddress}
                          onChange={(event) => setCustomerAddress(event.target.value)}
                          required={fulfillmentType === "delivery"}
                        />
                      </div>
                    </section>
                  )}
                  <div className={styles.orderDialogActions}>
                    <Button variant="ghost" type="button" onClick={() => setOrderDialogStep(1)}>
                      Back
                    </Button>
                    <Button className={styles.confirmOrderButton} type="submit" disabled={!canSendCustomerOrder}>
                      Send order <span>·</span> ${total.toFixed(2)}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

