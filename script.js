/* FaiZab orders panel. Real protection is in the Firestore rules. */
firebase.initializeApp(FIREBASE_CONFIG);
const auth = firebase.auth(), db = firebase.firestore(), inc = firebase.firestore.FieldValue.increment;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tk = n => "৳ " + Number(n).toLocaleString("en-US");
const PAY = { cod: "Cash on Delivery", mfs: "bKash / Nagad", bank: "Bank" };
let orders = [];
$("#in").onclick = () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
$("#out").onclick = () => auth.signOut();
auth.onAuthStateChanged(async u => {
  $("#out").hidden = !u; $("#who").textContent = u ? u.email : "";
  $("#gate").hidden = !!u; $("#panel").hidden = true; $("#deny").hidden = true;
  if (!u) return;
  try { await db.collection("orders").limit(1).get(); $("#panel").hidden = false; load(); }
  catch (e) {
    if (e.code === "permission-denied") { $("#dm").textContent = u.email; $("#deny").hidden = false; }
    else { $("#panel").hidden = false; load(); }
  }
});
const say = (t, bad) => { const m = $("#msg"); m.textContent = t; m.className = bad ? "er" : "ok"; };
const when = o => o.createdAt?.toDate ? o.createdAt.toDate().toLocaleString() : "";
async function load() {
  try { const s = await db.collection("orders").orderBy("createdAt", "desc").get(); orders = s.docs.map(d => ({ id: d.id, ...d.data() })); say(""); }
  catch (e) { orders = []; say(e.code === "permission-denied" ? "This Google account is not an admin." : "Could not load orders.", 1); }
  draw();
}
function draw() {
  $("#cnt").textContent = `(${orders.length})`;
  $("#list").innerHTML = orders.length ? orders.map(o => `<tr class="ord" onclick="openO('${o.id}')">
    <td onclick="event.stopPropagation()"><input type="checkbox" ${o.done ? "checked" : ""} onchange="mark('${o.id}',this)" aria-label="Done"></td>
    <td><b>${esc(o.name)}</b><br><small>${esc(o.phone)}</small></td><td>${tk(o.total)}</td>
    <td>${PAY[o.payment] || ""}<br><span class="tag ${o.done ? "d" : ""}">${o.done ? "Done" : "New"}</span></td><td><small>${when(o)}</small></td></tr>`).join("")
    : '<tr><td colspan="5">No orders yet.</td></tr>';
}
function openO(id) {
  const o = orders.find(x => x.id === id);
  $("#mod").innerHTML = `<div class="bd" onclick="if(event.target===this)closeO()"><div class="md"><button class="x" onclick="closeO()" aria-label="Close">×</button>
  <h2>${esc(o.name)}</h2><p><b>Mobile:</b> ${esc(o.phone)}</p><p><b>Email:</b> ${esc(o.email)}</p><p><b>Address:</b> ${esc(o.address)}</p>
  <p><b>Area:</b> ${o.area === "in" ? "Inside Dhaka" : "Outside Dhaka"} (${tk(o.delivery)})</p>
  <p><b>Payment:</b> ${PAY[o.payment] || ""}${o.trxId ? ` · TrxID: <b>${esc(o.trxId)}</b>` : ""}</p><p><b>Date:</b> ${when(o)}</p><hr style="margin:12px 0;border:0;border-top:1px solid #EEF4F6">
  ${(o.items || []).map(i => `<p>${esc(i.name)}<br><small>${esc(i.color || "")} · Size ${esc(i.size)} · x${i.qty} · ${tk(i.price * i.qty)}</small></p>`).join("")}
  <p><b>Subtotal:</b> ${tk(o.subtotal)}</p><p><b>Total:</b> ${tk(o.total)}</p></div></div>`;
}
const closeO = () => $("#mod").innerHTML = "";
async function mark(id, el) {
  const o = orders.find(x => x.id === id), done = el.checked, k = done ? -1 : 1;
  try {
    const b = db.batch(); b.update(db.collection("orders").doc(id), { done });
    (o.items || []).forEach(i => b.update(db.collection("products").doc(i.id), { ["sizes." + i.size]: inc(k * i.qty) }));
    await b.commit(); o.done = done; draw(); say(done ? "Marked done. Stock reduced." : "Unmarked. Stock restored.");
  } catch (e) { el.checked = !done; say("Could not update. Is a product in this order deleted, or are you not an admin?", 1); }
}
