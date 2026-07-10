try { eval(WScript.StdIn.ReadAll()); WScript.Echo('Syntax OK'); } catch(e) { WScript.Echo('Error on line ' + e.line + ': ' + e.message); }
