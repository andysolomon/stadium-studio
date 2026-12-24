/**
 * Makes TypeScriptToLua keep JavaScript's meaning where Luau's differs.
 *
 * In Luau only nil and false are false. The engine leans on 0, '' and NaN being false too (`length||1`, `if(count)`),
 * so every test of a value that may be a number or a string says so. `%` keeps the sign of its left side, and the few
 * library calls TypeScriptToLua does not know go to `support.luau`.
 */
import ts from 'typescript'
import * as tstl from 'typescript-to-lua'
import * as lua from 'typescript-to-lua/dist/LuaAST'
import {TransformationContext} from 'typescript-to-lua/dist/transformation/context'
import {transformInPrecedingStatementScope as scoped} from 'typescript-to-lua/dist/transformation/utils/preceding-statements'
import {transformOrderedExpressions as ordered} from 'typescript-to-lua/dist/transformation/visitors/expression-list'
import {transformLoopBody as loopBody} from 'typescript-to-lua/dist/transformation/visitors/loops/utils'
import {ScopeType} from 'typescript-to-lua/dist/transformation/utils/scope'
import {createRequire} from 'node:module'

type Context=tstl.TransformationContext
type Doubt={number:boolean;string:boolean}
const S=ts.SyntaxKind
/** Expressions whose value is only asked whether it is true. */
const asked=new WeakSet<ts.Node>()

/** Which false values, other than null and undefined, an expression of this type may hold. */
function doubt(checker:ts.TypeChecker,type:ts.Type):Doubt{
 if(type.flags&(ts.TypeFlags.Any|ts.TypeFlags.Unknown))return{number:true,string:true}
 if(type.isUnion())return type.types.map(t=>doubt(checker,t)).reduce((a,b)=>({number:a.number||b.number,string:a.string||b.string}))
 if(type.isIntersection())return type.types.map(t=>doubt(checker,t)).reduce((a,b)=>({number:a.number&&b.number,string:a.string&&b.string}))
 if(type.flags&(ts.TypeFlags.TypeParameter|ts.TypeFlags.IndexedAccess|ts.TypeFlags.Conditional)){
  const base=checker.getBaseConstraintOfType(type)
  return base&&base!==type?doubt(checker,base):{number:true,string:true}
 }
 if(type.isNumberLiteral())return{number:type.value===0,string:false}
 if(type.isStringLiteral())return{number:false,string:type.value===''}
 return{number:!!(type.flags&ts.TypeFlags.NumberLike),string:!!(type.flags&ts.TypeFlags.StringLike)}
}
const helper=(name:string)=>lua.createTableIndexExpression(lua.createIdentifier('____js'),lua.createStringLiteral(name))
/** Reading it twice costs little and does nothing else. */
function simple(e:lua.Expression):boolean{
 if(lua.isIdentifier(e))return true
 return lua.isTableIndexExpression(e)&&lua.isStringLiteral(e.index)&&simple(e.table)
}
const again=(e:lua.Expression):lua.Expression=>lua.isIdentifier(e)?lua.cloneIdentifier(e):lua.isTableIndexExpression(e)?lua.createTableIndexExpression(again(e.table),e.index):e
const join=(list:lua.Expression[],operator:lua.BinaryOperator)=>list.reduce((a,b)=>lua.createBinaryExpression(a,b,operator))
/** Whether a value is true to JavaScript. */
function truth(e:lua.Expression,d:Doubt):lua.Expression{
 if(!d.number&&!d.string)return e
 if(!simple(e))return lua.createCallExpression(helper('truthy'),[e])
 const list=[e]
 if(d.number)list.push(lua.createBinaryExpression(again(e),lua.createNumericLiteral(0),lua.SyntaxKind.InequalityOperator))
 if(d.string)list.push(lua.createBinaryExpression(again(e),lua.createStringLiteral(''),lua.SyntaxKind.InequalityOperator))
 if(d.number)list.push(lua.createBinaryExpression(again(e),again(e),lua.SyntaxKind.EqualityOperator))
 return lua.createParenthesizedExpression(join(list,lua.SyntaxKind.AndOperator))
}
const not=(e:lua.Expression)=>lua.createUnaryExpression(e,lua.SyntaxKind.NotOperator)
const bare=(n:ts.Expression):ts.Expression=>ts.isParenthesizedExpression(n)?bare(n.expression):n

/** An expression that is only asked whether it is true. */
function condition(context:Context,node:ts.Expression):lua.Expression{
 const n=bare(node)
 if(ts.isPrefixUnaryExpression(n)&&n.operator===S.ExclamationToken)return not(condition(context,n.operand))
 if(ts.isBinaryExpression(n)&&(n.operatorToken.kind===S.AmpersandAmpersandToken||n.operatorToken.kind===S.BarBarToken)){
  const both=n.operatorToken.kind===S.AmpersandAmpersandToken
  const left=condition(context,n.left),{precedingStatements:before,result:right}=scoped(context,()=>condition(context,n.right))
  if(!before.length)return lua.createParenthesizedExpression(lua.createBinaryExpression(left,right,both?lua.SyntaxKind.AndOperator:lua.SyntaxKind.OrOperator,n))
  const held=lua.createIdentifier(context.createTempName('held'))
  context.addPrecedingStatements([lua.createVariableDeclarationStatement(held,left),lua.createIfStatement(both?lua.cloneIdentifier(held):not(lua.cloneIdentifier(held)),lua.createBlock([...before,lua.createAssignmentStatement(lua.cloneIdentifier(held),right)]))])
  return lua.cloneIdentifier(held)
 }
 return truth(context.transformExpression(n),doubt(context.checker,context.checker.getTypeAtLocation(n)))
}
// Conditions are met in many visitors. Marking them here and answering in one place covers `if`, `for`, `while` and `do`.
const original=TransformationContext.prototype.transformExpression
TransformationContext.prototype.transformExpression=function(this:TransformationContext,node:ts.Expression){
 if(asked.delete(node))return condition(this,node)
 return original.call(this,node)
}
// `const a=…,b=…` is written as two statements. What the second has to do first must not go before the first.
const declarations=createRequire(import.meta.url)('typescript-to-lua/dist/transformation/visitors/variable-declaration')
const declare=declarations.transformVariableDeclaration as (context:Context,node:ts.VariableDeclaration)=>lua.Statement[]
const inOrder=(context:Context,node:ts.VariableDeclaration)=>{const {precedingStatements:before,result}=scoped(context,()=>declare(context,node));return[...before,...result]}
declarations.transformVariableDeclaration=inOrder
/** `a||b` and `a&&b` as values, where `a` may be 0 or ''. */
function choice(context:Context,node:ts.BinaryExpression){
 const or=node.operatorToken.kind===S.BarBarToken,d=doubt(context.checker,context.checker.getTypeAtLocation(node.left))
 if(!d.number&&!d.string)return context.superTransformExpression(node)
 let left=context.transformExpression(node.left)
 const {precedingStatements:before,result:right}=scoped(context,()=>context.transformExpression(node.right))
 if(before.length||!simple(left)){
  const held=lua.createIdentifier(context.createTempName('held'))
  context.addPrecedingStatements(lua.createVariableDeclarationStatement(held,left));left=held
  if(before.length){
   const test=truth(lua.cloneIdentifier(held),d)
   context.addPrecedingStatements(lua.createIfStatement(or?not(test):test,lua.createBlock([...before,lua.createAssignmentStatement(lua.cloneIdentifier(held),right)])))
   return lua.cloneIdentifier(held)
  }
 }
 const test=truth(again(left),d)
 return lua.createParenthesizedExpression(or?lua.createConditionalExpression(test,again(left),right,node):lua.createConditionalExpression(test,right,again(left),node))
}
/** Array methods whose callback answers yes or no. */
const asking=new Set(['filter','some','every','find','findIndex','findLast','findLastIndex'])
function ask(fn:ts.Expression){
 const f=bare(fn)
 if(!ts.isArrowFunction(f)&&!ts.isFunctionExpression(f))return
 if(!ts.isBlock(f.body)){asked.add(f.body);return}
 const visit=(n:ts.Node):void=>{if(ts.isFunctionLike(n))return;if(ts.isReturnStatement(n)&&n.expression)asked.add(n.expression);ts.forEachChild(n,visit)}
 ts.forEachChild(f.body,visit)
}
const fail=(node:ts.Node,message:string):never=>{
 const f=node.getSourceFile(),{line}=f.getLineAndCharacterOfPosition(node.getStart())
 throw new Error(`${f.fileName}:${line+1}: ${message}`)
}
const isMath=(e:ts.Expression)=>ts.isIdentifier(e)&&e.text==='Math'
/** What JavaScript writes with a sign and Luau with a function. Those that may give a negative number are in `support.luau`. */
const bits=new Map([[S.AmpersandToken,'band'],[S.BarToken,'bor'],[S.CaretToken,'bxor'],[S.LessThanLessThanToken,'lshift'],[S.GreaterThanGreaterThanToken,'arshift'],[S.GreaterThanGreaterThanGreaterThanToken,'rshift']])
const bit=(name:string,a:lua.Expression,b:lua.Expression,node:ts.Node)=>lua.createCallExpression(name==='rshift'?lua.createTableIndexExpression(lua.createIdentifier('bit32'),lua.createStringLiteral(name)):helper(name),[a,b],node)
/** The same, joined to an assignment. */
const joined=new Map([[S.AmpersandEqualsToken,'band'],[S.BarEqualsToken,'bor'],[S.CaretEqualsToken,'bxor'],[S.LessThanLessThanEqualsToken,'lshift'],[S.GreaterThanGreaterThanEqualsToken,'arshift'],[S.GreaterThanGreaterThanGreaterThanEqualsToken,'rshift']])
const refused=new Set([...joined.keys(),S.AmpersandAmpersandEqualsToken,S.BarBarEqualsToken,S.PercentEqualsToken])
/** `support.luau` answers for these, with no `self`. */
const sums=new Set(['hypot','imul','sign','cbrt'])
/** Functions of a browser or Node that the engine calls by name. */
const known=new Set(['structuredClone'])
/** Things it reads from there. `support.luau` has a small one of each. */
const outside=new Set(['globalThis','Date','document','Float64Array','Float32Array','Uint8Array'])

function call(node:ts.CallExpression,context:Context):lua.Expression{
 const f=node.expression
 if(ts.isIdentifier(f)&&f.text==='Boolean'&&node.arguments.length===1)return lua.createCallExpression(helper('truthy'),[context.transformExpression(node.arguments[0])])
 if(ts.isIdentifier(f)&&f.text==='Array')fail(node,'Give this array its contents.')
 if(ts.isIdentifier(f)&&known.has(f.text))return lua.createCallExpression(helper(f.text),ordered(context,node.arguments),node)
 if(ts.isPropertyAccessExpression(f)){
  const name=f.name.text,args=()=>ordered(context,node.arguments)
  // `Array(n).fill(x)`: a table has no length of its own to fill.
  const made=bare(f.expression)
  if(name==='fill'&&(ts.isNewExpression(made)||ts.isCallExpression(made))&&ts.isIdentifier(made.expression)&&made.expression.text==='Array'&&made.arguments?.length===1)
   return lua.createCallExpression(lua.createTableIndexExpression(lua.createIdentifier('table'),lua.createStringLiteral('create')),ordered(context,[made.arguments[0],node.arguments[0]]),node)
  if(isMath(f.expression)){
   if(sums.has(name))return lua.createCallExpression(helper(name),args(),node)
   // Math.max() of nothing is -Infinity, which Luau refuses to say.
   if((name==='max'||name==='min')&&node.arguments.length===1&&ts.isSpreadElement(node.arguments[0]))
    return lua.createCallExpression(lua.createTableIndexExpression(lua.createIdentifier('math'),lua.createStringLiteral(name)),[lua.createIdentifier(name==='max'?'-math.huge':'math.huge'),...args()],node)
  }
  if(ts.isIdentifier(f.expression)&&f.expression.text==='JSON'&&name==='stringify')return lua.createCallExpression(helper('stringify'),[context.transformExpression(node.arguments[0])],node)
  if(name==='toLocaleString')return lua.createCallExpression(helper('grouped'),[context.transformExpression(f.expression)],node)
  if(asking.has(name)&&node.arguments.length){
   const a=bare(node.arguments[0])
   ask(a)
   if(!ts.isArrowFunction(a)&&!ts.isFunctionExpression(a)&&!(ts.isIdentifier(a)&&a.text==='Boolean')){
    const [signature]=context.checker.getSignaturesOfType(context.checker.getTypeAtLocation(a),ts.SignatureKind.Call)
    const d=signature&&doubt(context.checker,signature.getReturnType())
    if(!d||d.number||d.string)fail(node,'The test given to '+name+' may answer with a number or a string.')
   }
   if((name==='findLast'||name==='findLastIndex')&&!ts.isOptionalChain(node))return lua.createCallExpression(helper(name),ordered(context,[f.expression,...node.arguments]),node)
  }
 }
 return context.superTransformExpression(node)
}
const markIf=(node:ts.IfStatement)=>{for(let n:ts.Statement|undefined=node;n&&ts.isIfStatement(n);n=n.elseStatement)asked.add(n.expression)}

/** Variables that are given a new value somewhere after they are declared, by file. */
const changed=new WeakMap<ts.SourceFile,Set<ts.Symbol>>()
function changes(context:Context,name:ts.Identifier){
 const file=context.sourceFile,assigns=(k:ts.SyntaxKind)=>k>=S.FirstAssignment&&k<=S.LastAssignment
 let set=changed.get(file)
 if(!set){
  const found=set=new Set<ts.Symbol>()
  const targets=(n:ts.Node):void=>{if(ts.isIdentifier(n)){const s=context.checker.getSymbolAtLocation(n);if(s)found.add(s)}else if(!ts.isPropertyAccessExpression(n)&&!ts.isElementAccessExpression(n))ts.forEachChild(n,targets)}
  const visit=(n:ts.Node):void=>{
   if(ts.isBinaryExpression(n)&&assigns(n.operatorToken.kind))targets(n.left)
   else if((ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))&&(n.operator===S.PlusPlusToken||n.operator===S.MinusMinusToken))targets(n.operand)
   else if((ts.isForOfStatement(n)||ts.isForInStatement(n))&&!ts.isVariableDeclarationList(n.initializer))targets(n.initializer)
   ts.forEachChild(n,visit)
  }
  visit(file);changed.set(file,set)
 }
 const symbol=context.checker.getSymbolAtLocation(name)
 return!symbol||set.has(symbol)
}
const isNumber=(context:Context,e:ts.Expression)=>!!(context.checker.getTypeAtLocation(e).flags&ts.TypeFlags.NumberLike)
/** A number that stays the same however often it is worked out. */
function steady(context:Context,node:ts.Expression):boolean{
 const e=bare(node)
 if(ts.isNumericLiteral(e))return true
 if(ts.isIdentifier(e))return isNumber(context,e)&&!changes(context,e)
 if(ts.isPrefixUnaryExpression(e))return e.operator===S.MinusToken&&steady(context,e.operand)
 if(ts.isBinaryExpression(e))return[S.PlusToken,S.MinusToken,S.AsteriskToken,S.SlashToken].includes(e.operatorToken.kind)&&steady(context,e.left)&&steady(context,e.right)
 return ts.isCallExpression(e)&&ts.isPropertyAccessExpression(e.expression)&&isMath(e.expression.expression)&&e.expression.name.text!=='random'&&e.arguments.every(a=>steady(context,a))
}
/** Certainly a whole number. */
function whole(context:Context,node:ts.Expression):boolean{
 const e=bare(node)
 if(ts.isNumericLiteral(e))return Number.isInteger(Number(e.text))
 if(ts.isPrefixUnaryExpression(e))return e.operator===S.MinusToken&&whole(context,e.operand)
 if(ts.isBinaryExpression(e))return[S.PlusToken,S.MinusToken,S.AsteriskToken].includes(e.operatorToken.kind)&&whole(context,e.left)&&whole(context,e.right)
 if(ts.isPropertyAccessExpression(e))return e.name.text==='length'&&context.checker.isArrayType(context.checker.getTypeAtLocation(e.expression))
 if(ts.isCallExpression(e)&&ts.isPropertyAccessExpression(e.expression)&&isMath(e.expression.expression)){
  const name=e.expression.name.text
  return['floor','ceil','round'].includes(name)||(name==='max'||name==='min')&&e.arguments.every(a=>whole(context,a))
 }
 if(ts.isIdentifier(e)&&!changes(context,e)){
  const d=context.checker.getSymbolAtLocation(e)?.valueDeclaration
  return!!d&&ts.isVariableDeclaration(d)&&!!d.initializer&&!ts.isForOfStatement(d.parent.parent)&&whole(context,d.initializer)
 }
 return false
}
/** What a counting loop counts by, or nothing where it does something else. */
function stepOf(e:ts.Expression|undefined,name:string){
 if(!e)return
 const n=bare(e),named=(x:ts.Expression)=>ts.isIdentifier(x)&&x.text===name
 if((ts.isPostfixUnaryExpression(n)||ts.isPrefixUnaryExpression(n))&&named(n.operand))return n.operator===S.PlusPlusToken?1:n.operator===S.MinusMinusToken?-1:undefined
 if(ts.isBinaryExpression(n)&&named(n.left)&&ts.isNumericLiteral(n.right)&&Number(n.right.text)>0)return n.operatorToken.kind===S.PlusEqualsToken?Number(n.right.text):n.operatorToken.kind===S.MinusEqualsToken?-Number(n.right.text):undefined
}
const within=(node:ts.Node,test:(n:ts.Node)=>boolean):boolean=>test(node)||!!ts.forEachChild(node,n=>within(n,test)||undefined)
const uses=(context:Context,node:ts.Node,symbol:ts.Symbol)=>within(node,n=>ts.isIdentifier(n)&&context.checker.getSymbolAtLocation(n)===symbol)
/** Loops written as `while`, whose `continue` has to take the step itself. */
const stepping=new WeakMap<ts.Node,<T>(x:T)=>T>()

/**
 * `for(let i=a;i<b;i++)`. Luau's own counting loop is quicker and gives each turn its own `i`, as JavaScript does, so it
 * is used wherever the count is all the loop does with `i`. The compiler's own version runs for ever on `continue`.
 */
function loop(node:ts.ForStatement,context:Context):lua.Statement{
 const before:lua.Statement[]=[],list=node.initializer
 context.pushScope(ScopeType.Loop,node)
 const declared=list&&ts.isVariableDeclarationList(list)?list.declarations:undefined,first=declared?.[0]
 const test=node.condition&&bare(node.condition)
 let result:lua.Statement|undefined
 if(first&&ts.isIdentifier(first.name)&&first.initializer&&test&&ts.isBinaryExpression(test)&&ts.isIdentifier(test.left)&&test.left.text===first.name.text){
  const {name,initializer}=first,step=stepOf(node.incrementor,name.text),k=test.operatorToken.kind,symbol=context.checker.getSymbolAtLocation(name)!
  const up=k===S.LessThanToken||k===S.LessThanEqualsToken,down=k===S.GreaterThanToken||k===S.GreaterThanEqualsToken,exact=k===S.LessThanEqualsToken||k===S.GreaterThanEqualsToken
  const written=within(node.statement,n=>{
   const target=ts.isBinaryExpression(n)&&n.operatorToken.kind>=S.FirstAssignment&&n.operatorToken.kind<=S.LastAssignment?n.left:(ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))&&(n.operator===S.PlusPlusToken||n.operator===S.MinusMinusToken)?n.operand:undefined
   return!!target&&uses(context,target,symbol)&&!ts.isElementAccessExpression(target)&&!ts.isPropertyAccessExpression(target)
  })
  if(step&&(step>0?up:down)&&!written&&steady(context,test.right)&&(exact||Number.isInteger(step)&&whole(context,initializer))){
   const start=scoped(context,()=>context.transformExpression(initializer))
   before.push(...start.precedingStatements)
   for(const d of declared!.slice(1))before.push(...inOrder(context,d))
   const variable=context.transformExpression(name) as lua.Identifier,edge=context.transformExpression(test.right)
   const math_=(f:string,x:lua.Expression)=>lua.createCallExpression(lua.createTableIndexExpression(lua.createIdentifier('math'),lua.createStringLiteral(f)),[x])
   const one=lua.createNumericLiteral(1),tight=whole(context,test.right)
   const limit=exact?edge:up?lua.createBinaryExpression(tight?edge:math_('ceil',edge),one,lua.SyntaxKind.SubtractionOperator):lua.createBinaryExpression(tight?edge:math_('floor',edge),one,lua.SyntaxKind.AdditionOperator)
   result=lua.createForStatement(lua.createBlock(loopBody(context,node)),lua.cloneIdentifier(variable),start.result,limit,step===1?undefined:lua.createNumericLiteral(step),node)
  }
 }
 if(!result){
  if(declared)for(const d of declared)before.push(...inOrder(context,d))
  else if(list)before.push(...context.transformStatements(ts.factory.createExpressionStatement(list as ts.Expression)))
  // A function made in the loop keeps the count of its own turn, so the count that goes on changing needs another name.
  const kept=(declared??[]).filter(d=>ts.isIdentifier(d.name)&&changes(context,d.name)&&within(node.statement,n=>ts.isFunctionLike(n)&&uses(context,n,context.checker.getSymbolAtLocation(d.name)!))).map(d=>(d.name as ts.Identifier).text)
  if(kept.length&&within(node.statement,n=>ts.isBinaryExpression(n)&&n.operatorToken.kind>=S.FirstAssignment&&n.operatorToken.kind<=S.LastAssignment&&ts.isIdentifier(n.left)&&kept.includes(n.left.text)))fail(node,'This loop changes a variable that a function in it keeps.')
  const renamed=<T,>(x:T):T=>{
   if(!kept.length)return x
   const walk=(n:any):void=>{if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(walk);return}if(lua.isIdentifier(n)&&kept.includes(n.text)){n.text='____'+n.text;return}for(const v of Object.values(n))if(v&&typeof v==='object')walk(v)}
   walk(x);return x
  }
  renamed(before);stepping.set(node,renamed)
  const body=loopBody(context,node)
  body.unshift(...kept.map(k=>lua.createVariableDeclarationStatement(lua.createIdentifier(k),lua.createIdentifier('____'+k))))
  let go:lua.Expression=lua.createBooleanLiteral(true)
  if(node.condition){
   const condition=node.condition
   asked.add(condition)
   const {precedingStatements:first,result:value}=scoped(context,()=>context.transformExpression(condition))
   renamed(first);renamed([value])
   if(first.length)body.unshift(...first,lua.createIfStatement(not(value),lua.createBlock([lua.createBreakStatement()])))
   else go=value
  }
  if(node.incrementor)body.push(...renamed(context.transformStatements(ts.factory.createExpressionStatement(node.incrementor))))
  result=lua.createWhileStatement(lua.createBlock(body),go,node)
 }
 context.popScope()
 return lua.createDoStatement([...before,result],node)
}
function onward(node:ts.ContinueStatement,context:Context):lua.Statement[]{
 let at:ts.Node=node.parent
 while(!ts.isIterationStatement(at,false))at=at.parent
 const renamed=stepping.get(at),step=renamed&&ts.isForStatement(at)&&at.incrementor?renamed(context.transformStatements(ts.factory.createExpressionStatement(at.incrementor))):[]
 return[...step,lua.createContinueStatement(node)]
}

export const plugin:tstl.Plugin={
 visitors:{
  [S.VariableStatement]:(node,context)=>node.declarationList.declarations.flatMap(d=>inOrder(context,d)),
  [S.NewExpression]:(node,context)=>{
   if(ts.isIdentifier(node.expression)&&node.expression.text==='Array'&&node.arguments?.length)fail(node,'Give this array its contents.')
   return context.superTransformExpression(node)
  },
  [S.IfStatement]:(node,context)=>{markIf(node);return context.superTransformStatements(node)},
  [S.WhileStatement]:(node,context)=>{asked.add(node.expression);return context.superTransformStatements(node)},
  [S.DoStatement]:(node,context)=>{asked.add(node.expression);return context.superTransformStatements(node)},
  [S.ForStatement]:loop,
  [S.ContinueStatement]:onward,
  [S.ConditionalExpression]:(node,context)=>{
   const test=condition(context,node.condition)
   const yes=scoped(context,()=>context.transformExpression(node.whenTrue)),no=scoped(context,()=>context.transformExpression(node.whenFalse))
   if(!yes.precedingStatements.length&&!no.precedingStatements.length)return lua.createParenthesizedExpression(lua.createConditionalExpression(test,yes.result,no.result,node))
   // What a branch has to do first must wait until that branch is taken.
   const held=lua.createIdentifier(context.createTempName('held')),set=(x:typeof yes)=>lua.createBlock([...x.precedingStatements,lua.createAssignmentStatement(lua.cloneIdentifier(held),x.result)])
   context.addPrecedingStatements([lua.createVariableDeclarationStatement(held),lua.createIfStatement(test,set(yes),set(no),node)])
   return lua.cloneIdentifier(held)
  },
  [S.ExpressionStatement]:(node,context)=>{
   const e=bare(node.expression)
   if(!ts.isBinaryExpression(e)||!refused.has(e.operatorToken.kind))return context.superTransformStatements(node)
   const name=joined.get(e.operatorToken.kind)
   if(!name||!ts.isIdentifier(e.left))fail(node,'Write this assignment out in full.')
   const to=context.transformExpression(e.left) as lua.Identifier
   return lua.createAssignmentStatement(to,bit(name!,lua.cloneIdentifier(to),context.transformExpression(e.right),e),node)
  },
  [S.PrefixUnaryExpression]:(node,context)=>node.operator===S.ExclamationToken?not(condition(context,node.operand))
   :node.operator===S.TildeToken?lua.createCallExpression(helper('bnot'),[context.transformExpression(node.operand)],node):context.superTransformExpression(node),
  [S.BinaryExpression]:(node,context)=>{
   const k=node.operatorToken.kind
   if(k===S.AmpersandAmpersandToken||k===S.BarBarToken)return choice(context,node)
   if(refused.has(k))fail(node,'Write this assignment out in full.')
   if(k===S.PercentToken)return lua.createCallExpression(lua.createTableIndexExpression(lua.createIdentifier('math'),lua.createStringLiteral('fmod')),ordered(context,[node.left,node.right]),node)
   if(bits.has(k)){const [a,b]=ordered(context,[node.left,node.right]);return bit(bits.get(k)!,a,b,node)}
   return context.superTransformExpression(node)
  },
  [S.CallExpression]:call,
  [S.Identifier]:(node,context)=>node.text==='Boolean'&&ts.isCallExpression(node.parent)&&node.parent.arguments.includes(node)?helper('truthySelf')
   :outside.has(node.text)?helper(node.text):context.superTransformExpression(node),
  // A sum handed over by name, as in `list.map(Math.floor)`. Whatever calls it passes a `self` first.
  [S.PropertyAccessExpression]:(node,context)=>node.name.text==='length'&&context.checker.getTypeAtLocation(node.expression).flags&ts.TypeFlags.StringLike&&!ts.isOptionalChain(node)
   ?lua.createCallExpression(helper('length'),[context.transformExpression(node.expression)],node):isMath(node.expression)&&/^[a-z]/.test(node.name.text)&&!(ts.isCallExpression(node.parent)&&node.parent.expression===node)
   ?lua.createCallExpression(helper('callback'),[lua.createTableIndexExpression(lua.createIdentifier('math'),lua.createStringLiteral(node.name.text))],node):context.superTransformExpression(node),
  [S.RegularExpressionLiteral]:node=>{
   const end=node.text.lastIndexOf('/')
   return lua.createCallExpression(helper('words'),[lua.createStringLiteral(node.text.slice(1,end)),lua.createStringLiteral(node.text.slice(end+1))])
  },
 },
}
