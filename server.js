const express = require('express');
const session = require('express-session');
const { products, categories } = require('./products');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'thecloudlearn-dev-secret',
    resave: false,
    saveUninitialized: true,
  })
);

app.use((req, res, next) => {
  if (!req.session.cart) req.session.cart = {};
  next();
});

function cartItems(cart) {
  return Object.entries(cart).map(([id, qty]) => {
    const product = products.find((p) => p.id === Number(id));
    return { ...product, qty, lineTotal: product.price * qty };
  });
}

function cartCount(cart) {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

app.get('/', (req, res) => {
  const { q, cat } = req.query;
  let list = products;
  if (cat) list = list.filter((p) => p.category === cat);
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.category.toLowerCase().includes(needle) ||
        p.desc.toLowerCase().includes(needle)
    );
  }
  res.render('index', {
    products: list,
    categories,
    activeCat: cat || '',
    q: q || '',
    cartCount: cartCount(req.session.cart),
  });
});

app.get('/product/:id', (req, res) => {
  const product = products.find((p) => p.id === Number(req.params.id));
  if (!product) return res.status(404).send('Product not found');
  res.render('product', { product, categories, cartCount: cartCount(req.session.cart) });
});

app.post('/cart/add/:id', (req, res) => {
  const id = req.params.id;
  const qty = Math.max(1, parseInt(req.body.qty, 10) || 1);
  req.session.cart[id] = (req.session.cart[id] || 0) + qty;
  res.redirect(req.body.redirectTo || '/');
});

app.post('/cart/update/:id', (req, res) => {
  const id = req.params.id;
  const qty = parseInt(req.body.qty, 10);
  if (!qty || qty < 1) delete req.session.cart[id];
  else req.session.cart[id] = qty;
  res.redirect('/cart');
});

app.post('/cart/remove/:id', (req, res) => {
  delete req.session.cart[req.params.id];
  res.redirect('/cart');
});

app.post('/cart/clear', (req, res) => {
  req.session.cart = {};
  res.redirect('/cart');
});

app.get('/cart', (req, res) => {
  const items = cartItems(req.session.cart);
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  res.render('cart', {
    items,
    subtotal,
    categories,
    cartCount: cartCount(req.session.cart),
  });
});

app.post('/checkout', (req, res) => {
  const items = cartItems(req.session.cart);
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const orderNumber = `CL-${Date.now().toString().slice(-8)}`;
  req.session.cart = {};
  res.render('order-confirmation', { orderNumber, subtotal, categories, cartCount: 0 });
});

app.get('/healthz', (req, res) => res.status(200).send('ok'));

app.listen(PORT, () => {
  console.log(`TheCloudLearn Mart running on port ${PORT}`);
});
