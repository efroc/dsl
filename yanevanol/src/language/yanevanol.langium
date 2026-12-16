grammar Yanevanol

// =====================================================================
// Robot (racine de l'AST)
// =====================================================================
entry Robot:
    functions+=FunctionDeclaration*;

// =====================================================================
// Fonctions
// =====================================================================
FunctionDeclaration:
    'fn'
    returnType=ReturnType
    name=EString
    '('
    (functionparameterdeclaration+=FunctionParameterDeclaration (',' functionparameterdeclaration+=FunctionParameterDeclaration)*)?
    ')'
    '{'
        (instructions+=Instruction (SEPARATOR instructions+=Instruction)*)?
    '}';

FunctionParameterDeclaration:
    type=Type
    name=EString;

// =====================================================================
// Instructions
// =====================================================================
Instruction:
    Clock | Rotation | Movement | FunctionInstruction | VariableDeclaration | Assignment | Loop | Conditions | ReturnExp;

Clock:
    'Clock'
    exp=Exp;

Rotation:
    (clockWise?='ClockWise')?
    'Rotation'
    rotation=Exp;

Movement:
    direction=Direction
    exp=Exp;

FunctionInstruction:
    functioncall=FunctionCall;

VariableDeclaration:
    'var'
    name=EString
    varType=Type
    ('=' expression=Exp)?;

Assignment:
    variable=[Variable:EString]
    '='
    val=Exp;

Loop:
    'loop' condition=Exp
    '{'
        (instructions+=Instruction (SEPARATOR instructions+=Instruction)*)?
    '}';

Conditions:
    'if' condition=Exp
    '{'
        (ifInstructions+=Instruction (SEPARATOR ifInstructions+=Instruction)*)?
    '}'
    ('elseInstructions'
    '{'
        (elseInstructions+=Instruction (SEPARATOR elseInstructions+=Instruction)*)?
    '}')?
    ;

ReturnExp:
    'return'
    (value=Exp)?;

// =====================================================================
// Expressions
// =====================================================================
Variable:
    VariableDeclaration | FunctionParameterDeclaration;

Exp:
    BinaryExp;

BinaryExp infers Exp:
    PrimaryExp ({infer BinOp.left=current} op=BinOpe right=PrimaryExp)*;

PrimaryExp infers Exp:
    ConstMeter
    | '(' Exp ')'
    | ConstInt | ConstBool | VarExp | UnOp | FuncExp;

ConstInt:
    value=EInt;

ConstMeter:
    '(' exp=Exp ')'
    'in'
    unit=MetricType;

ConstBool:
    value=EBoolean;

VarExp:
    variable=[Variable:EString];

UnOp:
    op=UnOpe
    exp=PrimaryExp;

FuncExp:
    functioncall=FunctionCall;

// =====================================================================
// Appels de fonction
// =====================================================================
FunctionCall:
    function=[FunctionDeclaration:EString]
    '('
    (functionParams+=Exp (',' functionParams+=Exp)*)?
    ')'
    ;

// =====================================================================
// Énumérations
// =====================================================================
Direction returns string:
    'Forward' | 'Backward' | 'Left' | 'Right';

MetricType returns string:
    'mm' | 'cm' | 'm';

Type returns string:
    'int' | 'bool';

ReturnType returns string:
    'void' | 'int' | 'bool';

BinOpe returns string:
    '+' | '-' | '*' | '/' | '%' | 'or' | 'and'
    | '==' | '!=' | '>=' | '>' | '<=' | '<';

UnOpe returns string:
    '!' | '-';

// =====================================================================
// Data type rules
// =====================================================================
EString returns string:
    STRING | ID;

EInt returns number:
    '-'? INT;

EBoolean returns string:
    BOOLEAN;

// =====================================================================
// Terminaux
// =====================================================================
hidden terminal WS: /\s+/;
terminal SEPARATOR: ';';
terminal BOOLEAN: 'true' | 'false';
terminal ID: /\^?[_a-zA-Z]\w*/;
terminal INT returns number: /[0-9]+/;
terminal STRING: /"(\\.|[^"\\])*"|'(\\.|[^'\\])*'/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;
hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;