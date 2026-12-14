import zipfile from 'mammoth/lib/zipfile.js';
import docxReader from 'mammoth/lib/docx/docx-reader.js';
import officeXml from 'mammoth/lib/docx/office-xml-reader.js';
import body from 'mammoth/lib/docx/body-reader.js';
import stylesReader from 'mammoth/lib/docx/styles-reader.js';
import numberingReader from 'mammoth/lib/docx/numbering-xml.js';
import relationshipsReader from 'mammoth/lib/docx/relationships-reader.js';
import contentTypesReader from 'mammoth/lib/docx/content-types-reader.js';
import fileReader from 'mammoth/lib/docx/files.js';
import xmlNodes from 'mammoth/lib/xml/nodes.js';

const attr=(element,name)=>element?.attributes['w:'+name];
const value=(element,name)=>attr(element?.first('w:'+name),'val');
const atLevel=(element,name,level)=>element?.children.find(child=>child.name==='w:'+name&&attr(child,'ilvl')===level);
const byId=(xml,name,id)=>new Map(xml.getElementsByTagName('w:'+name).map(element=>[attr(element,id),element]));
const restartAfterBreak=abstract=>abstract?.attributes['{http://schemas.microsoft.com/office/word/2012/wordml}restartNumberingAfterBreak'];
const enabled=value=>['1','true','on'].includes(value);

function normalizeNumberingOptOut(element) {
  if (element.name==='w:p') {
    const numPr=element.first('w:pPr')?.first('w:numPr');
    if (value(numPr,'numId')==='0'&&!numPr.first('w:ilvl'))
      numPr.children.unshift(xmlNodes.element('w:ilvl',{'w:val':'0'}));
  }
  for (const child of element.children??[]) normalizeNumberingOptOut(child);
}

function readNumbering(xml,styles,stylesXml) {
  if (!xml) return numberingReader.defaultNumbering;
  const base=numberingReader.readNumberingXml(xml,{styles});
  const numbers=byId(xml,'num','numId');
  const abstracts=byId(xml,'abstractNum','abstractNumId');
  const paragraphStyles=new Map((stylesXml?.getElementsByTagName('w:style')??[])
    .filter(style=>attr(style,'type')==='paragraph').map(style=>[attr(style,'styleId'),style]));
  function resolveLevel(numId,level,seen=new Set()) {
    if (!numId || seen.has(numId)) return {};
    seen.add(numId);
    const number=numbers.get(numId);
    const abstract=abstracts.get(value(number,'abstractNumId'));
    const override=atLevel(number,'lvlOverride',level);
    const overrideLevel=override?.first('w:lvl');
    const definition=atLevel(abstract,'lvl',level);
    const link=value(abstract,'numStyleLink');
    const inherited=link?resolveLevel(styles.findNumberingStyleById(link)?.numId,level,seen):{};
    return {
      format:value(overrideLevel,'numFmt')??value(definition,'numFmt')??inherited.format,
      start:value(override,'startOverride')??value(overrideLevel,'start')??value(definition,'start')??inherited.start,
      paragraphStyle:value(overrideLevel,'pStyle')??value(definition,'pStyle')??inherited.paragraphStyle,
      restart:restartAfterBreak(abstract)??inherited.restart,
    };
  }
  function findLevel(numId,level) {
    if (numId==='0') return null;
    const {format,start,restart}=resolveLevel(numId,level);
    const fallback=format===undefined?base.findLevel(numId,level):null;
    if (format===undefined&&start===undefined&&!fallback) return null;
    return {numId,level,isOrdered:format===undefined?(fallback?.isOrdered??true):format!=='bullet',
      start:/^\d+$/.test(start)?Number(start):1,restartAfterBreak:enabled(restart)};
  }
  return {
    findLevel,
    hasSectionRestarts:[...abstracts.values()].some(abstract=>enabled(restartAfterBreak(abstract))),
    findLevelByParagraphStyleId(styleId) {
      const numId=value(paragraphStyles.get(styleId)?.first('w:pPr')?.first('w:numPr'),'numId');
      if (numId!==undefined) {
        for (let level=0;level<9;level++) {
          const depth=String(level);
          if (resolveLevel(numId,depth).paragraphStyle===styleId) return findLevel(numId,depth);
        }
        return findLevel(numId,'0');
      }
      const level=base.findLevelByParagraphStyleId(styleId);
      if (!level) return null;
      for (const numId of numbers.keys()) if (base.findLevel(numId,level.level)===level) return findLevel(numId,level.level);
      return {...level,numId:null,start:1};
    },
  };
}

export async function readDocxBody(bytes) {
  const docxFile=await zipfile.openArrayBuffer(bytes);
  const paths=await docxReader._findPartPaths(docxFile);
  const {dirname,basename}=zipfile.splitPath(paths.mainDocument);
  const read=path=>officeXml.readXmlFromZipFile(docxFile,path);
  const [main,stylesXml,numberingXml,relationshipsXml,contentTypesXml]=await Promise.all([
    read(paths.mainDocument),read(paths.styles),read(paths.numbering),
    read(zipfile.joinPath(dirname,'_rels',basename+'.rels')),read('[Content_Types].xml'),
  ]);
  const documentBody=main?.first('w:body');
  if (!documentBody) throw new Error('Could not find the body element: are you sure this is a docx file?');
  normalizeNumberingOptOut(documentBody);
  const styles=stylesXml?stylesReader.readStylesXml(stylesXml):stylesReader.defaultStyles;
  const numbering=readNumbering(numberingXml,styles,stylesXml);
  const reader=body.createBodyReader({
    docxFile,styles,numbering,files:new fileReader.Files(),
    relationships:relationshipsXml?relationshipsReader.readRelationships(relationshipsXml):relationshipsReader.defaultValue,
    contentTypes:contentTypesXml?contentTypesReader.readContentTypesFromXml(contentTypesXml):contentTypesReader.defaultContentTypes,
  });
  const elements=documentBody.children;
  if (!numbering.hasSectionRestarts) return reader.readXmlElements(elements).value;
  const sections=[];
  let start=0;
  for (const [index,element] of elements.entries()) {
    if (element.name!=='w:p'||!element.first('w:pPr')?.first('w:sectPr')) continue;
    for (const node of reader.readXmlElements(elements.slice(start,index+1)).value) sections.push(node);
    sections.push({type:'sectionBreak'});
    start=index+1;
  }
  return sections.concat(reader.readXmlElements(elements.slice(start)).value);
}
