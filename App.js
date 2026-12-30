import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth, db, firebaseConfigured, loadProducts, loadCart, saveCart, createOrder, supabase } from './src/backend';
import { DEFAULT_PRODUCTS } from './src/catalog';

const Ctx = createContext(null);
const useStore = () => useContext(Ctx);
const money = n => `$${Number(n || 0).toFixed(2)}`;
const imageMap = {
  'images/wireless-earbuds.jpg': require('./assets/images/wireless-earbuds.jpg'),
  'images/airpods-max.jpg': require('./assets/images/airpods-max.jpg'),
  'images/foldable-headphones.jpg': require('./assets/images/foldable-headphones.jpg'),
  'images/vivefox-headphones.jpg': require('./assets/images/vivefox-headphones.jpg'),
  'images/jbl-tune-600btnc.jpg': require('./assets/images/jbl-tune-600btnc.jpg'),
  'images/open-ear-earbuds.jpg': require('./assets/images/open-ear-earbuds.jpg'),
  'images/monster-headphones.jpg': require('./assets/images/monster-headphones.jpg'),
  'images/mpow-ch6-kids.jpg': require('./assets/images/mpow-ch6-kids.jpg'),
  'images/laptop bags/laptop-bag-1.jpg': require('./assets/images/laptop bags/laptop-bag-1.jpg'),
  'images/laptop bags/laptop-bag-2.jpg': require('./assets/images/laptop bags/laptop-bag-2.jpg'),
  'images/laptop bags/laptop-bag-3.jpg': require('./assets/images/laptop bags/laptop-bag-3.jpg'),
  'images/laptop bags/laptop-bag-4.jpg': require('./assets/images/laptop bags/laptop-bag-4.jpg'),
  'images/laptop bags/laptop-bag-5.jpg': require('./assets/images/laptop bags/laptop-bag-5.jpg'),
  'images/laptop bags/laptop-bag-6.jpg': require('./assets/images/laptop bags/laptop-bag-6.jpg'),
  'images/laptop bags/laptop-bag-7.jpg': require('./assets/images/laptop bags/laptop-bag-7.jpg'),
  'images/laptop bags/laptop-bag-8.jpg': require('./assets/images/laptop bags/laptop-bag-8.jpg'),
  'images/landing.jpg': require('./assets/images/landing.jpg'),
  'images/sports.jpg': require('./assets/images/sports.jpg'),
  'images/vitaminc.jpg': require('./assets/images/vitaminc.jpg'),
  'images/lipbalm.jpg': require('./assets/images/lipbalm.jpg')
};
const categories = ['All', 'Electronics', 'Fashion', 'Home', 'Food', 'Bags', 'Sports', 'Health & Beauty'];

function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState(DEFAULT_PRODUCTS);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('All');
  useEffect(() => {
    let alive = true;
    const unsub = firebaseConfigured ? onAuthStateChanged(auth, async u => {
      if (!alive) return;
      setUser(u);
      if (u) {
        try { const c = await loadCart(u.uid); if (alive && c.length) setCart(c); } catch {}
      }
      setLoading(false);
    }) : (() => { setLoading(false); return () => {}; })();
    loadProducts().then(p => { if (alive && p?.length) setProducts(p); }).catch(() => {});
    AsyncStorage.getItem('cartwithpaypal:guest-cart').then(v => { if (alive && v) setCart(JSON.parse(v)); }).catch(() => {});
    return () => { alive = false; unsub(); };
  }, []);
  const persist = async next => {
    setCart(next);
    await AsyncStorage.setItem('cartwithpaypal:guest-cart', JSON.stringify(next));
    if (user) saveCart(user.uid, next).catch(() => {});
  };
  const add = async product => {
    const next = [...cart]; const line = next.find(x => String(x.id) === String(product.id));
    if (line) line.qty += 1; else next.push({ id: product.id, qty: 1 });
    await persist(next); Alert.alert('Added to cart', product.name);
  };
  const remove = id => persist(cart.filter(x => String(x.id) !== String(id)));
  const value = useMemo(() => ({ user, products, cart, loading, category, setCategory, add, remove, persist, refresh: async () => { const p = await loadProducts(); if (p?.length) setProducts(p); } }), [user, products, cart, loading, category]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function Button({ title, onPress, secondary = false, disabled = false }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.buttonSecondary, disabled && { opacity: .45 }]}><Text style={[styles.buttonText, secondary && styles.buttonSecondaryText]}>{title}</Text></Pressable>;
}
function Field({ label, value, onChangeText, secureTextEntry, keyboardType, placeholder }) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput style={styles.input} value={value} onChangeText={onChangeText} secureTextEntry={secureTextEntry} keyboardType={keyboardType} placeholder={placeholder || label} autoCapitalize="none" /></View>;
}
function Header({ title, subtitle }) { return <View style={styles.pageHeader}><Text style={styles.pageTitle}>{title}</Text>{subtitle ? <Text style={styles.subTitle}>{subtitle}</Text> : null}</View>; }
function ProductCard({ item, onPress }) {
  const source = imageMap[item.image] || (typeof item.image === 'string' && /^https?:\/\//i.test(item.image) ? { uri: item.image } : (typeof item.image_url === 'string' ? { uri: item.image_url } : null));
  return <Pressable onPress={onPress} style={styles.productCard}>
    {source ? <Image source={source} style={styles.productImage} resizeMode="cover" /> : <View style={[styles.productImage, styles.imageFallback]}><Text style={{fontSize:32}}>🛍️</Text></View>}
    <Text style={styles.productName} numberOfLines={2}>{item.name}</Text><Text style={styles.productCategory}>{item.type || item.category || 'Shop'}</Text>
    <View style={styles.productBottom}><Text style={styles.price}>{money(item.price)}</Text><Text style={styles.addIcon}>＋</Text></View>
  </Pressable>;
}
function HomeScreen({ navigation }) {
  const { products, add, setCategory } = useStore();
  const featured = products.filter(p => p.offer).slice(0, 6);
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <View style={styles.hero}><Text style={styles.eyebrow}>THE EVERYDAY MARKETPLACE</Text><Text style={styles.heroTitle}>Find what you love.</Text><Text style={styles.heroCopy}>Discover thoughtful picks across tech, fashion, home and more.</Text><Button title="Explore the shop" onPress={() => { setCategory('All'); navigation.navigate('Shop'); }} /></View>
    <Header title="Shop by category" subtitle="A little something for every part of life." />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:24}}>{categories.slice(1).map(c => <Pressable key={c} onPress={() => {setCategory(c); navigation.navigate('Shop');}} style={styles.categoryChip}><Text style={styles.categoryText}>{c}</Text></Pressable>)}</ScrollView>
    <Header title="Featured finds" subtitle="Popular picks selected for you." />
    <View style={styles.grid}>{featured.map(p => <ProductCard key={p.id} item={p} onPress={() => add(p)} />)}</View>
    <Text style={styles.hint}>Tap a product to add it to your cart. Open Shop to browse the full catalogue.</Text>
  </ScrollView>;
}
function ShopScreen() {
  const { products, add, category, setCategory } = useStore(); const [query, setQuery] = useState('');
  const shown = products.filter(p => (category === 'All' || (p.type || p.category) === category) && `${p.name} ${p.desc || ''}`.toLowerCase().includes(query.toLowerCase()));
  return <View style={styles.screen}><View style={styles.content}><Header title="Shop" subtitle={`${products.length} products to explore`} /><TextInput style={styles.search} placeholder="Search products" value={query} onChangeText={setQuery} />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:14}}>{categories.map(c => <Pressable key={c} onPress={() => setCategory(c)} style={[styles.categoryChip, category === c && styles.categoryActive]}><Text style={[styles.categoryText, category === c && {color:'#fff'}]}>{c}</Text></Pressable>)}</ScrollView></View>
    <FlatList data={shown} numColumns={2} keyExtractor={p => String(p.id)} contentContainerStyle={styles.listGrid} columnWrapperStyle={{gap:12}} renderItem={({item}) => <ProductCard item={item} onPress={() => add(item)} />} ListEmptyComponent={<Text style={styles.hint}>No products match your search.</Text>} />
  </View>;
}
function CartScreen({ navigation }) {
  const { products, cart, remove, persist, user } = useStore();
  const lines = cart.map(l => ({...l, product: products.find(p => String(p.id) === String(l.id))})).filter(l => l.product);
  const total = lines.reduce((s,l) => s + l.product.price * l.qty, 0);
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><Header title="Your cart" subtitle={`${lines.reduce((s,l)=>s+l.qty,0)} items in your bag`} />
    {lines.length ? lines.map(l => <View key={l.id} style={styles.cartLine}><View style={{flex:1}}><Text style={styles.productName}>{l.product.name}</Text><Text style={styles.subTitle}>{money(l.product.price)} × {l.qty}</Text></View><Text style={styles.price}>{money(l.product.price*l.qty)}</Text><Pressable onPress={() => remove(l.id)}><Text style={styles.removeText}>Remove</Text></Pressable></View>) : <View style={styles.empty}><Text style={{fontSize:42}}>🛒</Text><Text style={styles.sectionTitle}>Your cart is empty</Text><Text style={styles.subTitle}>Find something you'll love in the shop.</Text></View>}
    <View style={styles.totalRow}><Text style={styles.sectionTitle}>Subtotal</Text><Text style={styles.total}>{money(total)}</Text></View><Text style={styles.hint}>Shipping and any discounts are calculated at checkout.</Text>
    <Button title="Continue to checkout" disabled={!lines.length} onPress={() => navigation.navigate('Checkout')} />
    {!user && <Text style={styles.hint}>You can check out after signing in. Your cart is saved on this device.</Text>}
    <Button title="Clear cart" secondary disabled={!lines.length} onPress={() => Alert.alert('Clear cart?', 'Remove all items?', [{text:'Cancel',style:'cancel'},{text:'Clear',style:'destructive',onPress:()=>persist([])}])} />
  </ScrollView>;
}
function AccountScreen() {
  const { user } = useStore(); const [email,setEmail] = useState(''); const [password,setPassword] = useState(''); const [name,setName] = useState(''); const [mode,setMode] = useState('login'); const [busy,setBusy] = useState(false);
  const submit = async () => {
    if (!firebaseConfigured) return Alert.alert('Setup required','Add your Firebase settings to .env before signing in.');
    if (!email.trim() || !password) return Alert.alert('Missing details','Enter your email and password.');
    setBusy(true); try {
      if (mode === 'signup') { const cred = await createUserWithEmailAndPassword(auth,email.trim(),password); if (name.trim()) await updateProfile(cred.user,{displayName:name.trim()}); }
      else await signInWithEmailAndPassword(auth,email.trim(),password);
    } catch(e) { Alert.alert('Account error',e.message); } finally { setBusy(false); }
  };
  if (user) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><Header title="My account" subtitle="Your Shopcart profile" /><View style={styles.profileCircle}><Text style={{fontSize:28,color:'#fff'}}>{(user.displayName || user.email || 'U')[0].toUpperCase()}</Text></View><Text style={styles.sectionTitle}>{user.displayName || 'Shopcart shopper'}</Text><Text style={styles.subTitle}>{user.email}</Text><View style={{height:24}}/><Button title="Sign out" secondary onPress={() => signOut(auth)} /></ScrollView>;
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={styles.content}><Header title={mode==='login'?'Welcome back':'Create account'} subtitle="Sign in to sync your cart and track orders." />
    {mode==='signup' && <Field label="Full name" value={name} onChangeText={setName} />}
    <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address"/><Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
    <Button title={busy?'Please wait…':mode==='login'?'Sign in':'Create account'} onPress={submit} disabled={busy}/><Button title={mode==='login'?'Create an account':'I already have an account'} secondary onPress={()=>setMode(mode==='login'?'signup':'login')} />
    {!firebaseConfigured && <Text style={styles.warning}>Firebase is not configured yet. Copy .env.example to .env and add your Firebase project values.</Text>}
  </ScrollView></KeyboardAvoidingView>;
}
function CheckoutScreen({ navigation }) {
  const { user, cart, products, persist } = useStore(); const [address,setAddress] = useState(''); const [busy,setBusy] = useState(false);
  const lines = cart.map(l=>({...l,product:products.find(p=>String(p.id)===String(l.id))})).filter(l=>l.product);
  const total = lines.reduce((s,l)=>s+l.product.price*l.qty,0);
  const place = async () => {
    if (!user) return Alert.alert('Sign in required','Please sign in before placing an order.',[{text:'OK',onPress:()=>navigation.navigate('Account')}]);
    if (!address.trim()) return Alert.alert('Delivery address','Enter your delivery address.');
    setBusy(true); try {
      const id = await createOrder({userId:user.uid,customerName:user.displayName||'',customerEmail:user.email||'',deliveryAddress:address.trim(),items:lines.map(l=>({productId:l.id,name:l.product.name,price:l.product.price,quantity:l.qty})),subtotal:total,shipping:0,discount:0,total,paymentMethod:'cod',paymentStatus:'unpaid'});
      await persist([]); Alert.alert('Order placed',`Your order reference is ${id}. Payment is due on delivery.`,[{text:'Continue shopping',onPress:()=>navigation.navigate('Shop')}]);
    } catch(e) { Alert.alert('Could not place order',e.message); } finally { setBusy(false); }
  };
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={styles.content}><Header title="Checkout" subtitle="Confirm your delivery details." />
    {lines.map(l=><View key={l.id} style={styles.totalRow}><Text style={styles.productName}>{l.product.name} × {l.qty}</Text><Text style={styles.price}>{money(l.product.price*l.qty)}</Text></View>)}
    <View style={styles.totalRow}><Text style={styles.sectionTitle}>Total</Text><Text style={styles.total}>{money(total)}</Text></View>
    <Field label="Delivery address" value={address} onChangeText={setAddress} placeholder="Street, suburb, city, postal code" />
    <View style={styles.paymentInfo}><Text style={styles.sectionTitle}>Payment on delivery</Text><Text style={styles.subTitle}>This native build currently places unpaid orders for cash/card payment on delivery. PayPal and PayFast need mobile-compatible server checkout endpoints before live payments can be enabled.</Text></View>
    <Button title={busy?'Placing order…':'Place order'} onPress={place} disabled={busy||!lines.length}/>
    <Button title="Back to cart" secondary onPress={()=>navigation.goBack()} />
  </ScrollView></KeyboardAvoidingView>;
}
function InfoScreen() { return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><Header title="CartWithPaypal" subtitle="Your everyday marketplace."/><Text style={styles.bodyCopy}>This iOS app uses the product catalogue, Firebase account/order data, and Supabase product source from your existing web project. The original web API routes remain in the repository and should be deployed at the API origin configured in the app.</Text><View style={styles.paymentInfo}><Text style={styles.sectionTitle}>Mobile payment integration</Text><Text style={styles.subTitle}>The web project uses browser PayPal buttons and an HTML form post for PayFast. Those browser-only flows cannot be reused directly in React Native. The iOS app keeps checkout safe by not exposing payment secrets and currently supports payment-on-delivery orders. Add server-created PayPal orders/capture and a hosted PayFast checkout handoff to enable those methods.</Text></View></ScrollView>; }
const Tabs = createBottomTabNavigator(); const Stack = createNativeStackNavigator();
function MainTabs() { return <Tabs.Navigator screenOptions={{headerShown:false,tabBarActiveTintColor:'#111',tabBarInactiveTintColor:'#8b8b8b',tabBarStyle:{height:88,paddingTop:10,paddingBottom:24,borderTopColor:'#eee'}}}><Tabs.Screen name="Home" component={HomeScreen} options={{tabBarLabel:'Home',tabBarIcon:()=> <Text>⌂</Text>}}/><Tabs.Screen name="Shop" component={ShopScreen} options={{tabBarIcon:()=> <Text>▦</Text>}}/><Tabs.Screen name="Cart" component={CartScreen} options={{tabBarIcon:()=> <Text>🛒</Text>}}/><Tabs.Screen name="Account" component={AccountScreen} options={{tabBarIcon:()=> <Text>○</Text>}}/></Tabs.Navigator>; }
function Root() {
  const {loading} = useStore();
  if (loading) return <View style={styles.loading}><ActivityIndicator size="large" color="#111"/><Text style={styles.hint}>Loading CartWithPaypal…</Text></View>;
  return <NavigationContainer><Stack.Navigator><Stack.Screen name="Store" component={MainTabs} options={{headerShown:false}}/><Stack.Screen name="Checkout" component={CheckoutScreen} options={{title:'Checkout',headerBackTitle:'Back'}}/><Stack.Screen name="About" component={InfoScreen} options={{title:'About'}}/></Stack.Navigator></NavigationContainer>;
}
export default function App() { return <StoreProvider><StatusBar barStyle="dark-content" backgroundColor="#fff"/><Root/></StoreProvider>; }

const styles = StyleSheet.create({
  screen:{flex:1,backgroundColor:'#fff'}, content:{padding:20,paddingBottom:42}, loading:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#fff'},
  pageHeader:{marginTop:12,marginBottom:18}, pageTitle:{fontSize:30,fontWeight:'800',color:'#111',letterSpacing:-.8}, subTitle:{fontSize:14,color:'#777',lineHeight:21,marginTop:5},
  hero:{backgroundColor:'#f4f2ed',borderRadius:22,padding:24,marginBottom:30},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:2,color:'#777'},heroTitle:{fontSize:36,fontWeight:'900',color:'#111',marginTop:12,letterSpacing:-1.2},heroCopy:{fontSize:15,color:'#666',lineHeight:23,marginTop:8,marginBottom:20},
  button:{backgroundColor:'#111',borderRadius:12,paddingVertical:15,paddingHorizontal:18,alignItems:'center',marginTop:12},buttonText:{color:'#fff',fontSize:15,fontWeight:'700'},buttonSecondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#ddd'},buttonSecondaryText:{color:'#111'},
  categoryChip:{paddingHorizontal:16,paddingVertical:10,borderRadius:22,backgroundColor:'#f3f3f3',marginRight:8},categoryActive:{backgroundColor:'#111'},categoryText:{fontSize:12,fontWeight:'700',color:'#444'},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:14},listGrid:{paddingHorizontal:20,paddingBottom:40,gap:14},productCard:{width:'48%',borderRadius:16,backgroundColor:'#fff',marginBottom:4},productImage:{width:'100%',height:150,borderRadius:14,backgroundColor:'#f2f2f2'},imageFallback:{alignItems:'center',justifyContent:'center'},productName:{fontSize:14,fontWeight:'700',color:'#171717',marginTop:10,lineHeight:19},productCategory:{fontSize:11,color:'#888',marginTop:4},productBottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:8},price:{fontSize:15,fontWeight:'800',color:'#111'},addIcon:{fontSize:20,fontWeight:'600',color:'#111'},
  sectionTitle:{fontSize:17,fontWeight:'800',color:'#111'},hint:{fontSize:12,color:'#888',lineHeight:18,marginTop:14,marginBottom:12},search:{backgroundColor:'#f4f4f4',borderRadius:12,paddingHorizontal:15,paddingVertical:13,fontSize:15,marginBottom:14},
  cartLine:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:17,borderBottomWidth:1,borderBottomColor:'#eee'},removeText:{fontSize:12,color:'#a33',fontWeight:'700'},totalRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:14,borderBottomWidth:1,borderBottomColor:'#eee'},total:{fontSize:23,fontWeight:'900',color:'#111'},empty:{alignItems:'center',paddingVertical:48},field:{marginTop:16},fieldLabel:{fontSize:13,fontWeight:'700',color:'#333',marginBottom:8},input:{borderWidth:1,borderColor:'#e3e3e3',borderRadius:12,paddingHorizontal:14,paddingVertical:13,fontSize:15,color:'#111'},warning:{color:'#9a5a00',backgroundColor:'#fff6e6',padding:12,borderRadius:10,marginTop:18,fontSize:12,lineHeight:18},profileCircle:{width:72,height:72,borderRadius:36,backgroundColor:'#111',alignItems:'center',justifyContent:'center',marginBottom:16},paymentInfo:{padding:16,backgroundColor:'#f6f6f6',borderRadius:14,marginTop:20},bodyCopy:{fontSize:15,lineHeight:24,color:'#555'}
});
