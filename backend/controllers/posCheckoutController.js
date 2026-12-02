// WBS 1.1.1–1.1.3 — atomic Gulayan / Prutasan checkout.
const db = require('../config/db');
const round = (n,p) => Math.round((n+Number.EPSILON)*10**p)/10**p;
exports.create = async (req,res) => {
 const {department,lines,reference,cash}=req.body;
 if (!['gulayan','prutasan'].includes(department)||!Array.isArray(lines)||!lines.length||lines.length>200||typeof reference!=='string'||!reference||reference.length>80) return res.status(400).json({message:'Invalid checkout.'});
 const conn=await db.getConnection();
 try {
 await conn.beginTransaction();
 try { await conn.query('INSERT INTO pos_checkouts (reference,department,user_id) VALUES (?,?,?)',[reference,department,req.user.id]); }
 catch(e){ if(e.code!=='ER_DUP_ENTRY') throw e; const [[old]]=await conn.query('SELECT * FROM pos_checkouts WHERE reference=? FOR UPDATE',[reference]); if(old.user_id!==req.user.id||old.department!==department) throw new Error('Invalid checkout reference.'); await conn.rollback(); return res.json({total:Number(old.total),message:'Already saved.'}); }
 let total=0;
 for(const l of [...lines].sort((a,b)=>Number(a.item_id)-Number(b.item_id))){
 const [[item]]=await conn.query('SELECT * FROM inventory_items WHERE id=? AND department=? AND is_archived=0 FOR UPDATE',[l.item_id,department]);
 if(!item) throw new Error('Product not found.');
 const unit=l.unit, qty=Number(l.quantity), alt=unit!=='kg';
 if(!(department==='gulayan'?['kg','bundle','piece']:['kg','piece']).includes(unit)||!Number.isFinite(qty)||qty<=0||qty!==round(qty,3)||(alt&&!Number.isInteger(qty))) throw new Error('Invalid selling quantity or unit.');
 const price=Number(unit==='kg'?item.sell_price:unit==='piece'&&department==='gulayan'?item.piece_price:item.alternate_price);
 const weight=alt?round(qty*Number(unit==='piece'&&department==='gulayan'?item.piece_weight:item.alternate_weight),3):qty;
 if(!(price>0)||!Number.isFinite(weight)||weight<=0||weight!==round(weight,3)||weight>Number(item.quantity)) throw new Error(`Invalid price/weight or insufficient stock: ${item.name}`);
 const subtotal=round(qty*price,2), cogs=round(weight*Number(item.cost_per_kg),2);
 if(l.expected_price!=null&&Number(l.expected_price)!==price) throw new Error('Price changed. Refresh cart.');
 await conn.query('INSERT INTO sales (department,item_id,product,kilos,price_per_kilo,payment_method,total,cogs,selling_unit,quantity_sold,unit_price) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[department,item.id,item.name,weight,round(subtotal/weight,2),'Cash',subtotal,cogs,unit,qty,price]);
 await conn.query('UPDATE inventory_items SET quantity=quantity-? WHERE id=?',[weight,item.id]);
 await conn.query("INSERT INTO stock_movements (item_id,type,quantity,note,unit_cost) VALUES (?,'out',?,'Sale',?)",[item.id,weight,item.cost_per_kg]);
 total=round(total+subtotal,2);
 }
 if(!Number.isFinite(Number(cash))||Number(cash)<total) throw new Error('Insufficient cash.');
 await conn.query('UPDATE pos_checkouts SET total=? WHERE reference=?',[total,reference]);
 await conn.query('INSERT INTO activity_logs (user_id,username,department,action) VALUES (?,?,?,?)',[req.user.id,req.user.username,department,`POS checkout: ${total}`]);
 await conn.commit();res.json({total,message:'Sale completed.'});
 }catch(e){await conn.rollback();res.status(400).json({message:e.message});}finally{conn.release();}
};
