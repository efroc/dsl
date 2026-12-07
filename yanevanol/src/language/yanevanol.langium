grammar Yanevanol

// ---------------------------------------------------------------------
// Règle d'entrée (la première règle de la grammaire Xtext : Assignment)
// ---------------------------------------------------------------------
Assignment:
    'Assignment'
    '{'
        ('varName' varName=EString)?
        'val' val=Exp
    '}';

// ---------------------------------------------------------------------
// Expressions et instructions (types union)
// ---------------------------------------------------------------------
Exp:
    Movement | ConstInt | ConstMeter | ConstBool | VarExp | BinOp | UnOp | FuncExp;

Instruction:
    Clock | Rotation | FunctionInstruction | VariableDeclaration | Assignment | Loop | Conditions | ReturnExp;

// ---------------------------------------------------------------------
// Expressions
// ---------------------------------------------------------------------
Movement:
    'Movement'
    '{'
        ('direction' direction=Direction)?
        ('exp' exp=[Exp:EString])?
    '}';

ConstInt:
    'ConstInt'
    '{'
        ('value' value=EInt)?
    '}';

ConstMeter:
    'ConstMeter'
    '{'
        ('value' value=EInt)?
        ('unit' unit=MetricType)?
    '}';

ConstBool:
    (value?='value')?
    'ConstBool';

VarExp:
    'VarExp'
    '{'
        ('variable' variable=[Variable:EString])?
    '}';

BinOp:
    'BinOp'
    '{'
        'op' op=BinOpe
        'right' right=Exp
    '}';

UnOp:
    'UnOp'
    '{'
        'op' op=UnOpe
        'operand' operand=Exp
    '}';

FuncExp:
    'FuncExp'
    '{'
        'functioncall' functioncall=[FunctionCall:EString]
    '}';

// ---------------------------------------------------------------------
// Variables, fonctions
// ---------------------------------------------------------------------
Variable:
    'Variable'
    '{'
        ('varName' varName=EString)?
        ('varType' varType=Type)?
    '}';

FunctionCall:
    'FunctionCall'
    '{'
        'function' ^function=[FunctionDeclaration:EString]
        ('functionParams' '(' functionParams+=[Exp:EString] ( "," functionParams+=[Exp:EString])* ')' )?
    '}';

entry Robot:
    functions+=FunctionDeclaration*;

FunctionDeclaration:
    'Function'
    name=EString
    '{'
        ('returnType' returnType=ReturnType)?
        ('instructions' '{' instructions+=Instruction ( "," instructions+=Instruction)* '}' )?
        ('functionparameterdeclaration' '{' functionparameterdeclaration+=FunctionParameterDeclaration ( "," functionparameterdeclaration+=FunctionParameterDeclaration)* '}' )?
    '}';

FunctionParameterDeclaration:
    'FunctionParameterDeclaration'
    '{'
        ('type' type=Type)?
        ('paramName' paramName=EString)?
    '}';

// ---------------------------------------------------------------------
// Instructions
// ---------------------------------------------------------------------
Clock:
    'Clock'
    '{'
        ('time' time=EInt)?
        ('exp' exp=[Exp:EString])?
    '}';

Rotation:
    (ClockWise?='ClockWise')?
    'Rotation'
    '{'
        'rotation' rotation=[Exp:EString]
    '}';

FunctionInstruction:
    'FunctionInstruction'
    '{'
        'function' ^function=[FunctionDeclaration:EString]
        ('functionParameters' '(' functionParameters+=[Exp:EString] ( "," functionParameters+=[Exp:EString])* ')' )?
        'functioncall' functioncall=[FunctionCall:EString]
    '}';

VariableDeclaration:
    'VariableDeclaration'
    '{'
        'variable' variable=[Variable:EString]
        ('initialValue' initialValue=[Exp:EString])?
        ('expression' expression=Exp)?
    '}';

Loop:
    'Loop'
    '{'
        'condition' condition=Exp
        ('instructions' '{' instructions+=Instruction ( "," instructions+=Instruction)* '}' )?
    '}';

Conditions:
    'Conditions'
    '{'
        'condition' condition=Exp
        ('ifInstructions' '{' ifInstructions+=Instruction ( "," ifInstructions+=Instruction)* '}' )?
        ('elseInstructions' '{' elseInstructions+=Instruction ( "," elseInstructions+=Instruction)* '}' )?
    '}';

ReturnExp:
    'ReturnExp'
    '{'
        ('value' value=Exp)?
    '}';

// ---------------------------------------------------------------------
// Énumérations (Xtext enum -> union de mots-clés en Langium)
// ---------------------------------------------------------------------
Direction returns string:
    'FORWARD' | 'BACKWARD' | 'LEFT' | 'RIGHT';

MetricType returns string:
    'Millimeter' | 'Centimeter' | 'Meter';

Type returns string:
    'Int' | 'Bool';

BinOpe returns string:
    'Plus' | 'Minus' | 'Times' | 'Divide' | 'Modulo' | 'And' | 'Or'
    | 'Egal' | 'Diff' | 'SupEg' | 'Sup' | 'InfEg' | 'Inf';

UnOpe returns string:
    'Not' | 'UnMinus';

ReturnType returns string:
    'Void' | 'Int' | 'Bool';

// ---------------------------------------------------------------------
// Data type rules (ecore::EString / EInt / EBoolean)
// ---------------------------------------------------------------------
EString returns string:
    STRING | ID;

EInt returns number:
    '-'? INT;


// ---------------------------------------------------------------------
// Terminaux (équivalent de "with org.eclipse.xtext.common.Terminals")
// ---------------------------------------------------------------------
hidden terminal WS: /\s+/;
terminal ID: /\^?[_a-zA-Z][\w_]*/;
terminal INT returns number: /[0-9]+/;
terminal STRING: /"(\\.|[^"\\])*"|'(\\.|[^'\\])*'/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;
hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;
