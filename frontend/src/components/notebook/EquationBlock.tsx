
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  T,
  type TLShape,
} from "tldraw";
import katex from "katex";
import "katex/dist/katex.min.css";

export const EQUATION_TYPE = "math-equation" as const;
export const EQUATION_EDIT_EVENT = "mathai:edit-equation";

declare module "tldraw" {
  export interface TLGlobalShapePropsMap {
    "math-equation": {
      w: number;
      h: number;
      latex: string;
    };
  }
}

export type EquationShape = TLShape<typeof EQUATION_TYPE>;

export class EquationBlock extends BaseBoxShapeUtil<EquationShape> {
  static override type = EQUATION_TYPE;

  static override props = {
    w: T.number,
    h: T.number,
    latex: T.string,
  };

  getDefaultProps(): EquationShape["props"] {
    return {
      w: 340,
      h: 100,
      latex: String.raw`x^2-5x+6=0`,
    };
  }

  override canResize() {
    return true;
  }

  override onDoubleClick(shape: EquationShape) {
    window.dispatchEvent(
      new CustomEvent(EQUATION_EDIT_EVENT, {
        detail: { shapeId: shape.id },
      })
    );
  }

  component(shape: EquationShape) {
    const html = katex.renderToString(shape.props.latex, {
      displayMode: true,
      throwOnError: false,
      trust: false,
      output: "html",
    });

    return (
      <HTMLContainer
        id={shape.id}
        className="mathai-equation-shape"
        style={{
          width: shape.props.w,
          height: shape.props.h,
          pointerEvents: "all",
        }}
      >
        <div
          className="mathai-equation-content"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </HTMLContainer>
    );
  }

  
  override getIndicatorPath(shape: EquationShape) {
    const path = new Path2D();
    path.rect(0, 0, shape.props.w, shape.props.h);
    return path;
  }

}
